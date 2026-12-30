// Automatic Funding Readiness Reports.
// 1) GHL calls this (?token=) when someone submits the Business Funding Application: the client lands in the portal
//    at the beginning stage with Credit Card Stacking, the application is saved, and a report is queued.
// 2) Claude's scheduled run calls this (x-tbf-token header, JSON {action}) to pick up queued reports, save finished
//    ones for the team to review, and mark approved ones sent.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const SB_KEY = (() => { try { return (JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>)["default"]; } catch { return undefined; } })() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, SB_KEY, { auth: { persistSession: false } });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let k = 0; k < a.length; k++) d |= a.charCodeAt(k) ^ b.charCodeAt(k); return d === 0; }
const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
const BUCKET = "readiness";
const GHL_TOKEN = Deno.env.get("GHL_TOKEN") ?? "", GHL = "https://services.leadconnectorhq.com", LOC = "DcXn1H0ccRxDbSm6mqRC";
async function ghl(method: string, path: string, body?: unknown) {
  const r = await fetch(GHL + path, { method, headers: { Authorization: "Bearer " + GHL_TOKEN, Version: "2021-07-28", Accept: "application/json", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!r.ok) throw new Error(`GHL ${r.status}: ${String(j?.message ?? t).slice(0, 200)}`);
  return j;
}
// Adding a tag sets off the free GHL "Contact Tag" workflow that texts the team. The workflow removes the tag again.
async function tagContact(email: string, contactId: string | null, tag: string) {
  if (!GHL_TOKEN) return false;
  try {
    let cid = contactId;
    if (!cid) { const r = await ghl("POST", "/contacts/search", { locationId: LOC, pageLimit: 1, filters: [{ field: "email", operator: "eq", value: email }] }); cid = r?.contacts?.[0]?.id ?? null; }
    if (!cid) return false;
    await ghl("POST", `/contacts/${cid}/tags`, { tags: [tag] });
    return true;
  } catch { return false; }
}

// Never keep passwords (the MyFreeScoreNow login stays in GHL only).
function scrub(v: unknown, depth = 0): unknown {
  if (depth > 6) return null;
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => scrub(x, depth + 1));
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) { if (/pass(word)?|pwd/i.test(k)) continue; o[k] = scrub(x, depth + 1); }
    return o;
  }
  return typeof v === "string" ? v.slice(0, 5000) : v;
}
// Every (key, value) pair in the payload, flattened, so we can find fields whatever GHL calls them.
function pairs(v: unknown, key = "", out: [string, unknown][] = [], depth = 0): [string, unknown][] {
  if (depth > 6) return out;
  if (Array.isArray(v)) v.forEach((x) => pairs(x, key, out, depth + 1));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) pairs(x, key ? key + "." + k : k, out, depth + 1);
  else out.push([key, v]);
  return out;
}

async function intake(i: Record<string, unknown>) {
  const all = pairs(i);
  const find = (re: RegExp) => { const hit = all.find(([k, v]) => re.test(k) && str(v)); return hit ? str(hit[1]) : ""; };
  const email = (find(/(^|\.)email$/i) || str(i.email)).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "No email" }, 400);
  const first = find(/(^|\.)first_?name$/i), last = find(/(^|\.)last_?name$/i), phone = find(/(^|\.)phone$/i);
  const company = find(/legal.?name|company.?name|business.?name/i) || find(/(^|\.)company/i);
  const state = find(/(^|\.)state$/i).slice(0, 10);
  const contactId = find(/contact_?id$/i);

  // Credit report: an uploaded file, or access through MyFreeScoreNow.
  const how = find(/share.*credit.*report/i);
  const reportUrls = [...new Set(all.filter(([k, v]) => /credit.?report/i.test(k) && !/share/i.test(k) && /^https?:\/\//i.test(String(v ?? ""))).map(([, v]) => String(v)))].slice(0, 20);
  const method = /myfreescore|mfsn/i.test(how) ? "mfsn" : reportUrls.length ? "upload" : null;

  // The referring partner: a TBF- code anywhere in the payload, or the partner already on this client's file.
  let partner: string | null = null;
  for (const code of new Set(all.map(([, v]) => (String(v ?? "").match(/TBF-[A-Z0-9]{6}/) ?? [])[0]).filter(Boolean) as string[])) {
    const { data } = await db.from("partners").select("code").eq("code", code).is("removed_at", null).maybeSingle();
    if (data) { partner = data.code; break; }
  }
  // No code? Match the "Who referred you?" answer to a partner's name or company (only when exactly one partner fits).
  const referred = find(/referr?ed|who.*refer/i);
  if (!partner && referred && referred.length >= 3) {
    const q = referred.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
    const { data: ps } = await db.from("partners").select("code, first, last, company").is("removed_at", null).neq("role", "team");
    const hits = (ps ?? []).filter((p) => { const n = `${p.first ?? ""} ${p.last ?? ""}`.toLowerCase().trim(), c = String(p.company ?? "").toLowerCase().trim(); return (n.length > 3 && (q === n || q.includes(n))) || (c.length > 3 && (q === c || q.includes(c))); });
    if (hits.length === 1) partner = hits[0].code;
  }
  const { data: prior } = await db.from("deals").select("*").ilike("email", email).order("created_at", { ascending: false }).limit(1).maybeSingle();
  let deal = prior && prior.stage >= 1 && prior.stage < 10 ? prior : null;
  const now = new Date().toISOString();
  if (deal) {
    const up: Record<string, unknown> = { application_received_at: deal.application_received_at ?? now };
    if (!deal.company && company) up.company = company;
    if (!deal.phone && phone) up.phone = phone;
    if (!deal.state && state) up.state = state;
    if (!deal.product) up.product = "Credit Card Stacking";
    if (!deal.partner_code && partner) up.partner_code = partner;
    const { data } = await db.from("deals").update(up).eq("id", deal.id).select().single();
    deal = data ?? deal;
  } else {
    partner = partner ?? prior?.partner_code ?? null;
    const { data, error } = await db.from("deals").insert({ partner_code: partner, first, last, email, phone, company, state, product: "Credit Card Stacking", source: "application", stage: 1, application_received_at: now, notes: [] }).select().single();
    if (error || !data) return json({ error: "Could not save" }, 500);
    deal = data;
  }
  const { data: app, error: aerr } = await db.from("loan_applications").insert({ deal_id: deal.id, email, first, last, phone, company, credit_method: method, credit_report_urls: reportUrls, answers: scrub(i), ghl_contact_id: contactId || null }).select("id").single();
  if (aerr || !app) return json({ error: "Could not save" }, 500);

  // One open report per client: a new application refreshes it instead of making a second one.
  const status = reportUrls.length ? "queued" : "needs_report";
  const { data: open } = await db.from("readiness_reports").select("id, status").eq("deal_id", deal.id).in("status", ["needs_report", "queued", "failed"]).limit(1).maybeSingle();
  if (open) await db.from("readiness_reports").update({ application_id: app.id, status: open.status === "queued" ? "queued" : status, error: null }).eq("id", open.id);
  else await db.from("readiness_reports").insert({ deal_id: deal.id, application_id: app.id, status });
  if (status === "needs_report") await tagContact(email, contactId || null, "report-needs-credit-report");
  return json({ ok: true, deal: deal.id, application: app.id, status, partner: deal.partner_code ?? null });
}

async function signed(path: string | null, secs = 60 * 60 * 24 * 7) {
  if (!path) return null;
  const { data } = await db.storage.from(BUCKET).createSignedUrl(path, secs);
  return data?.signedUrl ?? null;
}

async function claude(i: Record<string, unknown>) {
  const action = str(i.action, 20), id = Number(i.id);
  if (action === "queue") {
    // Reports to build (new, or sent back with a note) and ones waiting on the team for a credit report.
    const { data: reps } = await db.from("readiness_reports").select("*").in("status", ["queued", "changes", "needs_report"]).order("created_at").limit(20);
    const out = [];
    for (const r of reps ?? []) {
      const [{ data: d }, { data: a }] = await Promise.all([
        db.from("deals").select("id, first, last, email, phone, company, state, product, partner_code, stage, created_at").eq("id", r.deal_id).maybeSingle(),
        r.application_id ? db.from("loan_applications").select("*").eq("id", r.application_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      const { data: p } = d?.partner_code ? await db.from("partners").select("code, first, last, email, company").eq("code", d.partner_code).maybeSingle() : { data: null };
      const files = await Promise.all((r.credit_report_paths ?? []).map((x: string) => signed(x, 3600)));
      out.push({ report: r, deal: d, application: a, partner: p, credit_report_files: [...(a?.credit_report_urls ?? []), ...files.filter(Boolean)] });
    }
    return json({ ok: true, reports: out });
  }
  if (action === "claim") {
    const { data } = await db.from("readiness_reports").select("attempts, status").eq("id", id).maybeSingle();
    if (!data || !["queued", "changes"].includes(data.status)) return json({ error: "Not available" }, 409);
    await db.from("readiness_reports").update({ status: "building", attempts: (data.attempts ?? 0) + 1 }).eq("id", id);
    return json({ ok: true });
  }
  if (action === "ready") {
    const { data: r } = await db.from("readiness_reports").select("id, deal_id").eq("id", id).maybeSingle();
    if (!r) return json({ error: "Not found" }, 404);
    let pdf_path: string | undefined;
    if (i.pdf_base64) {
      const bytes = Uint8Array.from(atob(String(i.pdf_base64)), (c) => c.charCodeAt(0));
      if (bytes.length > 15_000_000) return json({ error: "PDF too big" }, 400);
      pdf_path = `${r.deal_id}/readiness-report-${r.id}-${Date.now()}.pdf`;
      const { error } = await db.storage.from(BUCKET).upload(pdf_path, bytes, { contentType: "application/pdf", upsert: true });
      if (error) return json({ error: "Upload failed" }, 500);
    }
    const up: Record<string, unknown> = { status: "ready", error: null, review_note: null };
    for (const k of ["score", "max_score"]) if (i[k] !== undefined) up[k] = Number(i[k]);
    for (const k of ["verdict", "team_summary", "affiliate_summary", "client_email_subject", "client_email_body", "plan_url"]) if (i[k] !== undefined) up[k] = str(i[k], 6000);
    if (pdf_path) up.pdf_path = pdf_path;
    await db.from("readiness_reports").update(up).eq("id", id);
    const { data: info } = await db.from("readiness_reports").select("deal_id, application_id").eq("id", id).maybeSingle();
    const [{ data: dd }, { data: aa }] = await Promise.all([
      db.from("deals").select("email").eq("id", info?.deal_id ?? 0).maybeSingle(),
      db.from("loan_applications").select("ghl_contact_id").eq("id", info?.application_id ?? 0).maybeSingle(),
    ]);
    const tagged = dd?.email ? await tagContact(dd.email, aa?.ghl_contact_id ?? null, "report-ready-for-review") : false;
    return json({ ok: true, pdf_path, tagged });
  }
  if (action === "fail") {
    await db.from("readiness_reports").update({ status: "failed", error: str(i.error, 1000) }).eq("id", id);
    return json({ ok: true });
  }
  if (action === "approved") {
    const { data: reps } = await db.from("readiness_reports").select("*").eq("status", "approved").order("reviewed_at").limit(20);
    const out = [];
    for (const r of reps ?? []) {
      const { data: d } = await db.from("deals").select("id, first, last, email, company, partner_code").eq("id", r.deal_id).maybeSingle();
      const { data: p } = d?.partner_code ? await db.from("partners").select("code, first, last, email, report_summaries_off, removed_at, is_test").eq("code", d.partner_code).maybeSingle() : { data: null };
      out.push({ report: r, deal: d, partner: p, pdf_url: await signed(r.pdf_path, 3600 * 24) });
    }
    return json({ ok: true, reports: out });
  }
  if (action === "sent") {
    const { data: r } = await db.from("readiness_reports").select("*").eq("id", id).maybeSingle();
    if (!r) return json({ error: "Not found" }, 404);
    const up: Record<string, unknown> = { status: "sent", sent_at: r.sent_at ?? new Date().toISOString() };
    if (i.affiliate_sent) {
      up.affiliate_sent_at = new Date().toISOString();
      // The partner also sees the summary on the client's file in their portal.
      const { data: d } = await db.from("deals").select("notes").eq("id", r.deal_id).maybeSingle();
      const text = str(r.affiliate_summary, 2000);
      if (d && text && !(d.notes ?? []).some((n: { text?: string }) => n.text === text)) await db.from("deals").update({ notes: [...(d.notes ?? []), { at: new Date().toISOString(), by: "The Business Funders", text }] }).eq("id", r.deal_id);
    }
    await db.from("readiness_reports").update(up).eq("id", id);
    return json({ ok: true });
  }
  return json({ error: "Bad request" }, 400);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  const { data: cfg } = await db.from("app_config").select("value").eq("key", "reports_token").maybeSingle();
  const header = req.headers.get("x-tbf-token") ?? "", query = new URL(req.url).searchParams.get("token") ?? "";
  const token = header || query;
  if (!cfg?.value || !same(token, cfg.value)) return json({ error: "Not allowed" }, 401);
  let i: Record<string, unknown>;
  try { i = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  // Claude's runs send the header and an action. GHL's webhook sends the form, with the token in the address.
  if (header && i.action) return claude(i);
  return intake(i);
});
