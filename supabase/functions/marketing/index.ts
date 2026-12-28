// Affiliate and recruit marketing. Runs every hour from pg_cron, decides who is due which message,
// and sends it through GHL so it lands in the contact's GHL conversation. Team actions: preview, plan, send tests.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { AFF, REC, sampleCtx, refLink, money, newsMsg, type Ctx, type Msg, type Rctx, type News } from "./copy.ts";
import { PLAYBOOK } from "./playbook.ts";

// Supabase's new secret key; the old service_role key is only a fallback while it still exists.
const SB_KEY = (() => { try { return (JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>)["default"]; } catch { return undefined; } })() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, SB_KEY, { auth: { persistSession: false } });
const TOKEN = Deno.env.get("GHL_TOKEN") ?? "";
const GHL = "https://services.leadconnectorhq.com", LOC = "DcXn1H0ccRxDbSm6mqRC";
const FIELDS = { stage: "A5Kz0GsyED2icpkcmQZr", points: "p4jqdVLu0k8BGPVovidg", rank: "ogEwgGA5dAKGKHAxBnRl", link: "4TvPc0maJccPxSPtPXNG", referred: "KyIJ9MliKeQypY655r9K", funded: "5h6qgpiDzynfNjL9ol43", profession: "ImlVZkcJoukC0xP5cP9l", volume: "R9S5xAeyGFogce4mc5lw", needs: "J7lobzAY41P66u50Iyuq", professionOther: "sGvTzPGxm6DjxBJKis3w" };
const STAGE_TAGS = ["aff-new", "aff-first-referral", "aff-earning", "aff-quiet", "aff-top3"];
// One GHL tag per line of work, e.g. profession-tax-pro, so the team can filter and segment by profession.
const PROF_TAGS = Object.keys(PLAYBOOK).map((k) => "profession-" + k);
const NEEDS: Record<string, string> = { funding: "Business funding", credit: "Credit repair", both: "Both", unsure: "Not sure yet" };
const SEGMENTS: [string, string][] = [["recruit-funded-client", "funded-client"], ["recruit-professional", "professional"], ["recruit-general", "general"]];
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-tbf-token", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const DAY = 864e5;
// Other partners only ever see a first name and last initial.
const mask = (n: string) => { const p = String(n ?? "").trim().split(/\s+/).filter(Boolean); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : (p[0] ?? "A partner"); };

async function ghl(method: string, path: string, body?: unknown, version = "2021-07-28") {
  const r = await fetch(GHL + path, { method, headers: { Authorization: "Bearer " + TOKEN, Version: version, Accept: "application/json", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!r.ok) throw new Error(`GHL ${r.status}: ${String(j?.message ?? t).slice(0, 200)}`);
  return j;
}
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let k = 0; k < a.length; k++) d |= a.charCodeAt(k) ^ b.charCodeAt(k); return d === 0; }
async function setting(key: string) { const { data } = await db.from("program_settings").select("value").eq("key", key).maybeSingle(); return (data?.value as string) ?? ""; }

/* Hours behind Eastern time, by state, for the sign-up day text (sent 9am to 9pm where the partner lives). */
const BEHIND: Record<string, number> = { AL: 1, AR: 1, IL: 1, IA: 1, KS: 1, LA: 1, MN: 1, MS: 1, MO: 1, NE: 1, ND: 1, OK: 1, SD: 1, TN: 1, TX: 1, WI: 1,
  AZ: 2, CO: 2, ID: 2, MT: 2, NM: 2, UT: 2, WY: 2, CA: 3, NV: 3, OR: 3, WA: 3, AK: 4, HI: 5 };
const localHour = (state: string, etHour: number) => (etHour - (BEHIND[String(state ?? "").toUpperCase()] ?? 0) + 24) % 24;
/* Eastern time: messages go out every day, 10am to 6pm. */
function eastern(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
const monthName = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const ymd = (iso: string) => new Date(iso).toISOString().slice(0, 10);
const days = (iso: string | null) => (iso ? (Date.now() - new Date(iso).getTime()) / DAY : Infinity);

type Due = { email: string; contactId?: string; audience: "affiliate" | "recruit"; seq: string; step: string; msg: Msg; who: string };

async function context() {
  const E = eastern(), lastM = E.m === 1 ? { y: E.y - 1, m: 12 } : { y: E.y, m: E.m - 1 };
  const lastKey = `${lastM.y}-${String(lastM.m).padStart(2, "0")}-01`;
  const [{ data: affs }, { data: cur }, { data: prev }, { data: prods }, { data: winners }, { data: news }] = await Promise.all([
    db.rpc("mkt_affiliates"), db.rpc("program_leaderboard_all", {}), db.rpc("program_leaderboard_all", { p_month: lastKey }),
    db.from("products").select("payout_pct, hv_payout_pct, fee_pct, override_pct, name, active, open_to_all").eq("active", true),
    db.from("program_winners").select("month, partner_code").eq("month", lastKey),
    // Team posts marked "email every partner" in the last two weeks, oldest first.
    db.from("news").select("id, kind, subject, text, link, author, created_at").eq("email_out", true).gte("created_at", new Date(Date.now() - 14 * DAY).toISOString()).order("created_at"),
  ]);
  const common = (k: string, d: number) => { const c: Record<string, number> = {}; let best = d, n = 0; (prods ?? []).filter((p: any) => p.open_to_all && !/^unsure/i.test(p.name)).forEach((p: any) => { c[p[k]] = (c[p[k]] ?? 0) + 1; if (c[p[k]] > n) { n = c[p[k]]; best = +p[k]; } }); return best; };
  const rates = { rate: common("payout_pct", 30), hvRate: common("hv_payout_pct", 50), feePct: common("fee_pct", 10), override: common("override_pct", 2.5) };
  const prizeText = await setting("prize_text"), prizeMin = +(await setting("prize_min_affiliates") || 10);
  const daysInMonth = new Date(Date.UTC(E.y, E.m, 0)).getUTCDate();
  const win = (winners ?? [])[0], winRow = win ? (prev ?? []).find((r: any) => r.code === win.partner_code) : null;
  const libraryOn = (await setting("mkt_library")) === "on";
  const videosOn = (await setting("mkt_videos")) === "on";
  return { E, news: (news ?? []) as (News & { created_at: string })[], libraryOn, videosOn, affs: (affs ?? []) as any[], cur: (cur ?? []) as any[], prev: (prev ?? []) as any[], rates, prizeText, prizeMin, daysLeft: daysInMonth - E.d,
    month: monthName(E.y, E.m), lastMonth: monthName(lastM.y, lastM.m), monthKey: `${E.y}-${String(E.m).padStart(2, "0")}`, lastKey: lastKey.slice(0, 7), winner: winRow?.name ?? "" };
}

function ctxFor(a: any, X: Awaited<ReturnType<typeof context>>): Ctx {
  const me = X.cur.find((r) => r.code === a.code), ahead = me && me.rank > 1 ? X.cur[me.rank - 2] : null, lm = X.prev.find((r) => r.code === a.code);
  const hv = !!a.high_volume || !!a.fulfillment; // fulfillment partners earn a flat 50%
  return { first: a.first ?? "", code: a.code, rate: hv ? X.rates.hvRate : X.rates.rate, hvRate: X.rates.hvRate, feePct: X.rates.feePct, override: X.rates.override,
    confirmed: !!a.confirmed, sms: !!a.sms_ok && !!a.phone, rank: me?.rank ?? 0, total: X.cur.length, points: me?.points ?? 0,
    gap: ahead ? ahead.points - me.points + 1 : 0, aheadName: ahead ? mask(ahead.name) : "", aheadRank: ahead?.rank ?? 0, fundedThisMonth: me?.funded_deals ?? 0,
    month: X.month, lastMonth: X.lastMonth, daysLeft: X.daysLeft, top: X.prev.filter((r) => r.points > 0).slice(0, 3).map((r) => ({ rank: r.rank, name: r.code === a.code ? "You" : mask(r.name), points: r.points })),
    lastRank: lm?.rank ?? 0, lastPoints: lm?.points ?? 0, winner: X.winner ? mask(X.winner) : "", prizeText: X.prizeText, prizeLive: !!X.prizeText && X.cur.length >= X.prizeMin,
    prizeMin: X.prizeMin, affCount: X.cur.length, company: "", amount: 0, high: hv, profession: a.profession ?? "", fulfillment: !!a.fulfillment };
}
function stageOf(a: any) {
  const quiet = days(a.last_referral_at ?? a.created_at) >= 30;
  return quiet ? "aff-quiet" : a.funded > 0 ? "aff-earning" : a.referrals > 0 ? "aff-first-referral" : "aff-new";
}

/* What each affiliate is due right now, most urgent first. Only the first one goes out per run. */
function affiliateCandidates(a: any, c: Ctx, X: Awaited<ReturnType<typeof context>>, sent: Map<string, number>) {
  const out: { seq: string; step: string; key: string; msg: Msg }[] = [];
  const add = (seq: string, step: string, key: string, extra: Partial<Ctx> = {}) => { const m = AFF[key].make({ ...c, ...extra }); if (m.channel === "sms" && !c.sms) return; out.push({ seq, step, key, msg: m }); };
  const age = days(a.created_at), has = (step: string) => sent.has(step);
  // The day they sign up: a welcome text that tells them where our emails come from, so they find and save them.
  if (age < 1) add("welcome", "welcome-sms", "welcome-sms");
  if (a.referrals >= 1 && days(a.first_referral_at) <= 3) add("milestone", "first-referral", "first-referral", { company: a.first_company ?? "" });
  if (a.funded >= 1 && days(a.first_funded_at) <= 7) { add("milestone", "first-funded", "first-funded", { company: a.first_funded_company ?? "" }); if (has("first-funded")) add("milestone", "first-funded-sms", "first-funded-sms"); }
  for (const p of a.payouts ?? []) add("milestone", "payout-" + p.deal, "payout", { company: p.company ?? "", amount: +p.amount || 0 });
  if (!a.confirmed && age >= 1 && age <= 90) { add("activate", "activate-1", "activate-1"); const t = sent.get("activate-1"); if (t && Date.now() - t >= 4 * DAY) add("activate", "activate-2", "activate-2"); }
  const monthStart = Date.UTC(X.E.y, X.E.m - 1, 1);
  if (new Date(a.created_at).getTime() < monthStart - 7 * DAY && X.E.d <= 4) add("monthly", "month-" + X.lastKey, "month");
  if (X.E.d >= 15 && X.E.d <= 18 && age >= 7) add("monthly", "mid-" + X.monthKey, "mid");
  // The two partner videos (portal walkthrough, how to win), once the team turns them on: day 2, then 3+ days later.
  if (X.videosOn && age >= 2) { add("video", "vid-1", "vid-1"); const v = sent.get("vid-1"); if (v && age >= 6 && Date.now() - v >= 3 * DAY) add("video", "vid-2", "vid-2"); }
  if (a.referrals === 0) for (const [step, day] of [["onb-1", 1], ["onb-2", 2], ["onb-3", 3], ["onb-4", 5], ["onb-5", 7], ["onb-6", 8], ["onb-7", 11], ["onb-8", 14], ["onb-9", 15]] as [string, number][]) if (age >= day && age < day + 3) add("onboard", step, step);
  // Wins, tools, trainings and updates the team chose to email, from the day after sign-up.
  if (age >= 1) for (const n of X.news) if (!has("news-" + n.id)) out.push({ seq: "news", step: "news-" + n.id, key: "news", msg: newsMsg(c, n) });
  if (age >= 21) { const anchor = a.last_referral_at ?? a.created_at, q = days(anchor);
    for (const [k, d] of [["wb30", 30], ["wb45", 45], ["wb60", 60]] as [string, number][]) if (q >= d && q < d + 5) add("winback", `${k}-${ymd(anchor)}`, k); }
  // Profession playbook: three emails a week apart, once we know what they do. Until then, one email asks.
  if (a.profession) {
    const gap = (step: string) => { const t = sent.get(step); return !!t && Date.now() - t >= 7 * DAY; };
    if (age >= 18) add("playbook", "pro-1", "pro-1");
    if (gap("pro-1")) add("playbook", "pro-2", "pro-2");
    if (gap("pro-2")) add("playbook", "pro-3", "pro-3");
  } else if (age >= 4) add("playbook", "profile-ask", "profile-ask");
  // Tools and trainings: one a week after onboarding, in order, once the team turns the series on.
  if (X.libraryOn && age >= 21) {
    const lib = Object.keys(AFF).filter((k) => k.startsWith("lib-")), lastLib = Math.max(0, ...lib.map((k) => sent.get(k) ?? 0));
    const next = lib.find((k) => !has(k));
    if (next && Date.now() - lastLib >= 7 * DAY) add("library", next, next);
  }
  return out.filter((x) => !sent.has(x.step));
}

async function sentMap(audience: string) {
  const { data } = await db.from("mkt_log").select("email, step, created_at").eq("audience", audience).eq("status", "sent").gte("created_at", new Date(Date.now() - 400 * DAY).toISOString());
  const m = new Map<string, Map<string, number>>();
  for (const r of data ?? []) { const e = r.email.toLowerCase(); if (!m.has(e)) m.set(e, new Map()); m.get(e)!.set(r.step, new Date(r.created_at).getTime()); }
  return m;
}
const lastSent = (m?: Map<string, number>) => Math.max(0, ...(m ? [...m.values()] : []));

/* Keep each affiliate's GHL contact in step: stage tags and numbers, so the team can filter and segment in GHL too. */
async function syncAffiliate(a: any, c: Ctx) {
  const stage = stageOf(a), top = c.rank > 0 && c.rank <= 3 && c.points > 0;
  const prof = a.profession && PLAYBOOK[a.profession] ? a.profession : "";
  const want = [stage, ...(top ? ["aff-top3"] : []), ...(prof ? ["profession-" + prof] : [])];
  const fields = { [FIELDS.stage]: stage.replace("aff-", ""), [FIELDS.points]: c.points, [FIELDS.rank]: c.rank, [FIELDS.link]: refLink(a.code), [FIELDS.referred]: a.referrals, [FIELDS.funded]: a.funded,
    // The profession field only ever holds a list choice, so GHL filters stay clean; a typed "Other" answer has its own field.
    [FIELDS.profession]: prof ? PLAYBOOK[prof].label : "", [FIELDS.professionOther]: prof === "other" ? a.profession_other ?? "" : "", [FIELDS.volume]: a.client_volume ?? "", [FIELDS.needs]: NEEDS[a.client_needs] ?? "" };
  const hash = JSON.stringify([want, fields, a.first, a.last, a.phone]);
  const { data: known } = await db.from("mkt_contacts").select("*").eq("email", a.email.toLowerCase()).maybeSingle();
  if (known?.sync_hash === hash) return known.contact_id as string;
  const up = await ghl("POST", "/contacts/upsert", { locationId: LOC, email: a.email, firstName: a.first ?? "", lastName: a.last ?? "", ...(a.phone ? { phone: a.phone } : {}),
    customFields: Object.entries(fields).map(([id, v]) => ({ id, field_value: v })) });
  const id = up?.contact?.id as string;
  const remove = [...STAGE_TAGS, ...PROF_TAGS].filter((t) => !want.includes(t));
  await ghl("POST", `/contacts/${id}/tags`, { tags: want });
  await ghl("DELETE", `/contacts/${id}/tags`, { tags: remove }).catch(() => {});
  await db.from("mkt_contacts").upsert({ email: a.email.toLowerCase(), contact_id: id, sync_hash: hash, synced_at: new Date().toISOString() });
  return id;
}

/* Recruits come from GHL tags. Anyone who becomes a partner, gets recruit-stop, or is do-not-disturb drops out. */
async function enrollRecruits() {
  const { data: partners } = await db.from("partners").select("email");
  const isPartner = new Set((partners ?? []).map((p: any) => String(p.email ?? "").toLowerCase()));
  const { data: existing } = await db.from("mkt_recruits").select("email, stopped_at");
  const known = new Set((existing ?? []).map((r: any) => r.email));
  let added = 0;
  for (const [tag, segment] of SEGMENTS) {
    let page = 1;
    while (page < 20) {
      const r = await ghl("POST", "/contacts/search", { locationId: LOC, page, pageLimit: 100, filters: [{ field: "tags", operator: "contains", value: tag }] });
      const list = r?.contacts ?? [];
      for (const ct of list) {
        const email = String(ct.email ?? "").toLowerCase();
        if (!email || known.has(email)) continue;
        known.add(email);
        const stopNow = isPartner.has(email) || (ct.tags ?? []).includes("recruit-stop") || ct.dnd === true;
        await db.from("mkt_recruits").insert({ email, contact_id: ct.id, segment, first: ct.firstName ?? ct.firstNameRaw ?? "", phone: ct.phone ?? "", ...(stopNow ? { stopped_at: new Date().toISOString(), stop_reason: isPartner.has(email) ? "already a partner" : "opted out" } : {}) });
        if (!stopNow) added++;
      }
      if (list.length < 100) break;
      page++;
    }
  }
  return added;
}

async function recruitDue(X: Awaited<ReturnType<typeof context>>, sentAll: Map<string, Map<string, number>>) {
  const { data: recs } = await db.from("mkt_recruits").select("*").is("stopped_at", null);
  const { data: partners } = await db.from("partners").select("email");
  const isPartner = new Set((partners ?? []).map((p: any) => String(p.email ?? "").toLowerCase()));
  const due: (Due & { rec: any })[] = [];
  for (const r of recs ?? []) {
    if (isPartner.has(r.email)) { await db.from("mkt_recruits").update({ stopped_at: new Date().toISOString(), stop_reason: "joined as a partner" }).eq("email", r.email); continue; }
    const sent = sentAll.get(r.email) ?? new Map(), age = days(r.enrolled_at);
    if (Date.now() - lastSent(sent) < 20 * 3600e3) continue;
    const c: Rctx = { first: r.first ?? "", segment: r.segment, ...X.rates };
    const next = REC.find((s) => !sent.has(s.step) && age >= s.day && !(REC.find((x) => x.step === s.step)!.make(c).channel === "sms" && !r.phone));
    if (!next) { if (REC.every((s) => sent.has(s.step) || (s.make(c).channel === "sms" && !r.phone))) await db.from("mkt_recruits").update({ stopped_at: new Date().toISOString(), stop_reason: "finished" }).eq("email", r.email); continue; }
    due.push({ email: r.email, contactId: r.contact_id, audience: "recruit", seq: "recruit-" + r.segment, step: next.step, msg: next.make(c), who: r.first || r.email, rec: r });
  }
  return due;
}

// Josh: everything for the partner program comes from the partnership address.
const PARTNER_FROM = "The Business Funders Partner Team <partnership@thebusinessfunders.com>";
async function deliver(contactId: string, msg: Msg, subjectPrefix = "") {
  if (msg.channel === "email") return ghl("POST", "/conversations/messages", { type: "Email", contactId, emailFrom: PARTNER_FROM, subject: subjectPrefix + (msg.subject ?? ""), html: msg.body });
  return ghl("POST", "/conversations/messages", { type: "SMS", contactId, message: (subjectPrefix ? subjectPrefix : "") + msg.body });
}
async function blocked(contactId: string, channel: "email" | "sms") {
  const r = await ghl("GET", `/contacts/${contactId}`);
  const ct = r?.contact ?? {}, ds = ct.dndSettings ?? {}, key = channel === "email" ? "Email" : "SMS";
  return ct.dnd === true || ds?.[key]?.status === "active" || (ct.tags ?? []).includes("recruit-stop");
}

async function run(mode: string, dry: boolean) {
  const X = await context(), E = X.E;
  const inWindow = E.h >= 10 && E.h < 18; // every day of the week, 10am to 6pm Eastern
  const affSent = await sentMap("affiliate"), recSent = await sentMap("recruit");
  const plan: { audience: string; who: string; email: string; step: string; channel: string; subject?: string }[] = [];
  const report = { synced: 0, enrolled: 0, sent: 0, failed: 0, skipped: 0, inWindow, mode, errors: [] as string[] };
  const { data: st } = await db.from("partners").select("code, state");
  const stateOf = new Map((st ?? []).map((r: any) => [r.code, r.state ?? ""]));
  // Affiliates
  for (const a of X.affs) {
    const c = ctxFor(a, X), sent = affSent.get(a.email.toLowerCase()) ?? new Map();
    let contactId: string | undefined;
    if (!dry && TOKEN) { try { contactId = await syncAffiliate(a, c); report.synced++; } catch (e) { report.errors.push(`sync ${a.code}: ${(e as Error).message}`); } }
    const cands = affiliateCandidates(a, c, X, sent);
    const milestone = cands.find((x) => x.seq === "milestone");
    const pick = milestone ?? (Date.now() - lastSent(sent) >= 20 * 3600e3 ? cands[0] : undefined);
    if (!pick) continue;
    plan.push({ audience: "affiliate", who: `${a.first} ${a.last}`.trim(), email: a.email, step: pick.step, channel: pick.msg.channel, subject: pick.msg.subject });
    // The welcome text goes out any day, 9am to 9pm their time; everything else keeps the normal window.
    const h = localHour(stateOf.get(a.code) ?? "", E.h), okNow = pick.step === "welcome-sms" ? h >= 9 && h < 21 : inWindow;
    if (dry || mode !== "live" || !okNow || !contactId) continue;
    try {
      if (await blocked(contactId, pick.msg.channel)) { await db.from("mkt_log").insert({ email: a.email, contact_id: contactId, audience: "affiliate", seq: pick.seq, step: pick.step, channel: pick.msg.channel, status: "skipped", detail: "do not disturb" }); report.skipped++; continue; }
      const ins = await db.from("mkt_log").insert({ email: a.email, contact_id: contactId, audience: "affiliate", seq: pick.seq, step: pick.step, channel: pick.msg.channel, status: "sent" });
      if (ins.error) continue; // already sent by an overlapping run
      await deliver(contactId, pick.msg); report.sent++;
    } catch (e) {
      await db.from("mkt_log").delete().eq("email", a.email).eq("step", pick.step).eq("status", "sent");
      await db.from("mkt_log").insert({ email: a.email, contact_id: contactId, audience: "affiliate", seq: pick.seq, step: pick.step, channel: pick.msg.channel, status: "failed", detail: (e as Error).message.slice(0, 300) });
      report.failed++;
    }
  }
  // Recruits
  if (TOKEN && !dry) { try { report.enrolled = await enrollRecruits(); } catch (e) { report.errors.push("enroll: " + (e as Error).message); } }
  for (const d of await recruitDue(X, recSent)) {
    plan.push({ audience: "recruit", who: d.who, email: d.email, step: d.step, channel: d.msg.channel, subject: d.msg.subject });
    if (dry || mode !== "live" || !inWindow || !TOKEN) continue;
    try {
      if (await blocked(d.contactId!, d.msg.channel)) {
        if (d.msg.channel === "email") { await db.from("mkt_recruits").update({ stopped_at: new Date().toISOString(), stop_reason: "opted out" }).eq("email", d.email); }
        await db.from("mkt_log").insert({ email: d.email, contact_id: d.contactId, audience: "recruit", seq: d.seq, step: d.step, channel: d.msg.channel, status: d.msg.channel === "sms" ? "sent" : "skipped", detail: "do not disturb" });
        report.skipped++; continue;
      }
      const ins = await db.from("mkt_log").insert({ email: d.email, contact_id: d.contactId, audience: "recruit", seq: d.seq, step: d.step, channel: d.msg.channel, status: "sent" });
      if (ins.error) continue;
      await deliver(d.contactId!, d.msg); report.sent++;
    } catch (e) {
      await db.from("mkt_log").delete().eq("email", d.email).eq("step", d.step).eq("status", "sent");
      await db.from("mkt_log").insert({ email: d.email, contact_id: d.contactId, audience: "recruit", seq: d.seq, step: d.step, channel: d.msg.channel, status: "failed", detail: (e as Error).message.slice(0, 300) });
      // GHL won't email an address it has marked invalid, so stop trying instead of failing every run.
      if (/e-?mail is invalid/i.test((e as Error).message)) await db.from("mkt_recruits").update({ stopped_at: new Date().toISOString(), stop_reason: "invalid email" }).eq("email", d.email);
      report.failed++;
    }
  }
  return { ...report, plan };
}

/* Once a day per partner: ask GHL which of our emails they opened, for the Team Desk's "Last opened" column.
   Each email's status is cached; only unopened ones from the last 30 days are asked about again. */
const OPENED = new Set(["opened", "clicked", "replied"]);
async function syncOpens() {
  const out = { partners: 0, checked: 0, errors: [] as string[] };
  const { data: ps } = await db.from("partners").select("id, email, role, removed_at, opens_checked_at").is("removed_at", null);
  let budget = 300;
  for (const p of ps ?? []) {
    if (p.role === "team" || !p.email || days(p.opens_checked_at) < 0.9 || budget <= 0) continue;
    const email = String(p.email).toLowerCase();
    try {
      const { data: l } = await db.from("mkt_log").select("contact_id").in("email", [...new Set([p.email, email])]).not("contact_id", "is", null).order("created_at", { ascending: false }).limit(1);
      let cid: string | undefined = l?.[0]?.contact_id;
      if (!cid) { const r = await ghl("POST", "/contacts/search", { locationId: LOC, pageLimit: 1, filters: [{ field: "email", operator: "eq", value: email }] }); cid = r?.contacts?.[0]?.id; }
      const now = new Date().toISOString();
      if (!cid) { await db.from("partners").update({ opens_checked_at: now }).eq("id", p.id); continue; }
      const conv = await ghl("GET", `/conversations/search?locationId=${LOC}&contactId=${cid}`, undefined, "2021-04-15");
      const ids: { id: string; sent: string; subject: string }[] = [];
      for (const c of conv?.conversations ?? []) {
        let last = "";
        for (let pg = 0; pg < 5; pg++) {
          const r = await ghl("GET", `/conversations/${c.id}/messages?limit=100${last ? "&lastMessageId=" + last : ""}`, undefined, "2021-04-15");
          const box = r?.messages ?? {};
          for (const m of box.messages ?? []) {
            if (m.messageType !== "TYPE_EMAIL" || m.direction === "inbound") continue;
            const e = m.meta?.email ?? {};
            for (const id of e.messageIds ?? [m.id]) ids.push({ id, sent: m.dateAdded, subject: e.subject ?? "" });
          }
          if (!box.nextPage || !box.lastMessageId) break;
          last = box.lastMessageId;
        }
      }
      const { data: have } = await db.from("mkt_email_status").select("message_id, status").eq("email", email);
      const known = new Map((have ?? []).map((r: any) => [r.message_id, r.status]));
      const rows: any[] = [];
      for (const x of ids) {
        const st = known.get(x.id);
        if (st !== undefined && (OPENED.has(st) || days(x.sent) > 30)) continue;
        if (budget-- <= 0) break;
        try {
          const r = await ghl("GET", `/conversations/messages/email/${x.id}`, undefined, "2021-04-15");
          const e = r?.emailMessage ?? r;
          rows.push({ message_id: x.id, email, subject: e.subject ?? x.subject, status: e.status ?? null, sent_at: e.dateAdded ?? x.sent, updated_at: e.dateUpdated ?? null, checked_at: now });
          out.checked++;
        } catch (err) { out.errors.push(`email ${x.id}: ${(err as Error).message}`); }
      }
      if (rows.length) await db.from("mkt_email_status").upsert(rows);
      const { data: all } = await db.from("mkt_email_status").select("status, updated_at").eq("email", email);
      const opened = (all ?? []).filter((r: any) => OPENED.has(r.status));
      const lastOpen = opened.reduce((t: string | null, r: any) => (r.updated_at && (!t || r.updated_at > t) ? r.updated_at : t), null);
      await db.from("partners").update({ emails_sent: (all ?? []).length, emails_opened: opened.length, last_open_at: lastOpen, opens_checked_at: now }).eq("id", p.id);
      out.partners++;
    } catch (err) { out.errors.push(`${email}: ${(err as Error).message}`); }
  }
  return out;
}

function preview() {
  const c = sampleCtx();
  const aff = Object.entries(AFF).filter(([key]) => !key.startsWith("pro-")).map(([key, t]) => ({ audience: "affiliate", key, label: t.label, when: t.when, ...t.make({ ...c, company: c.company, amount: c.amount }) }));
  // Playbooks: the same three emails, written for each line of work.
  const pro = Object.entries(PLAYBOOK).flatMap(([slug, p]) => ["pro-1", "pro-2", "pro-3"].map((key) => ({ audience: "playbook-" + slug, key, label: AFF[key].label, when: AFF[key].when, ...AFF[key].make({ ...c, profession: slug }) })));
  const rec = ["funded-client", "professional", "general"].flatMap((segment) => REC.map((s) => ({ audience: "recruit-" + segment, key: s.step, label: s.label, when: `Day ${s.day} after they're tagged`, ...s.make({ first: "Jordan", segment, rate: 30, hvRate: 50, feePct: 10, override: 2.5 }) })));
  // A sample team post, so the team can see how a win looks by email.
  const news = [{ audience: "affiliate", key: "news", label: "Team post by email (sample client win)", when: "When the team posts and ticks \"Email every partner\"",
    ...newsMsg(c, { id: 0, kind: "client-win", subject: "Client win: $85,000 for a trucking company in Texas", text: "A trucking company in Texas came to us after their bank said no. Two weeks later they were approved for $85,000 to add two trucks.\n\nThe partner who sent them did one thing: they asked.", link: null, author: "The Business Funders team" }) }];
  return [...aff, ...news, ...pro, ...rec];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  let i: Record<string, unknown> = {};
  try { i = await req.json(); } catch { /* empty body is fine for the scheduler */ }
  const action = String(i.action ?? "run");
  // The scheduler proves itself with a shared token; people prove they're on the team with their login.
  const { data: cfg } = await db.from("app_config").select("value").eq("key", "mkt_cron_token").maybeSingle();
  const cron = !!cfg?.value && same(req.headers.get("x-tbf-token") ?? "", cfg.value);
  let team = false;
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!cron && auth && auth.split(".").length === 3) {
    const { data } = await db.auth.getUser(auth);
    if (data?.user) { const { data: p } = await db.from("partners").select("role").eq("id", data.user.id).maybeSingle(); team = p?.role === "team"; }
  }
  if (!cron && !team) return json({ error: "Not allowed" }, 401);
  const mode = await setting("mkt_mode");

  if (action === "status") return json({ ok: true, token: !!TOKEN, mode, window: eastern() });
  if (action === "preview" && team) return json({ ok: true, messages: preview() });
  if (action === "plan") return json({ ok: true, token: !!TOKEN, ...(await run(mode, true)) });
  if (action === "send_tests" && team) {
    if (!TOKEN) return json({ error: "The GHL token isn't set up yet, so nothing can send." }, 400);
    const contactId = await setting("mkt_test_contact");
    if (!contactId) return json({ error: "Set the test contact first." }, 400);
    // By default: every affiliate message, the full funded-client recruit series, and the professional emails whose wording differs.
    const only = String(i.key ?? ""), diff = ["r-1", "r-2", "r-5"];
    const list = preview().filter((m) => only ? `${m.audience}:${m.key}` === only
      : m.audience === "affiliate" || m.audience === "recruit-funded-client" || (m.audience === "recruit-professional" && diff.includes(m.key)));
    // GHL only lets one contact receive so many messages in a short window, so tests go in batches of 8, starting at "from".
    const from = Math.max(0, Math.floor(Number(i.from) || 0)), batch = list.slice(from, from + 8);
    let n = 0, limited = false; const errors: string[] = [];
    for (const m of batch) {
      try { await deliver(contactId, m as Msg, "[TEST] "); n++; await db.from("mkt_log").insert({ email: "test:" + contactId, contact_id: contactId, audience: "test", seq: m.audience, step: m.key + "-" + Date.now(), channel: m.channel, status: "sent" }); }
      catch (e) { const msg = (e as Error).message; if (msg.startsWith("GHL 429")) { limited = true; break; } errors.push(`${m.label}: ${msg}`); }
    }
    return json({ ok: errors.length === 0, sent: n, errors, next: from + n + errors.length, total: list.length, limited });
  }
  if (action === "run") {
    if (mode === "off") return json({ ok: true, mode, note: "Marketing is off." });
    if (!TOKEN) return json({ ok: false, mode, note: "The GHL token isn't set up yet." });
    const result = await run(mode, false);
    let opens: unknown = null;
    try { opens = await syncOpens(); } catch (e) { opens = { error: (e as Error).message }; }
    return json({ ok: true, ...result, opens });
  }
  // Refresh the email-open counts now, without sending anything.
  if (action === "opens") { if (!TOKEN) return json({ ok: false, note: "The GHL token isn't set up yet." }); return json({ ok: true, opens: await syncOpens() }); }
  return json({ error: "Bad request" }, 400);
});
