// Keeps GHL in step with the partner portal, alongside the marketing function.
//  - "email": a partner changed their login email, so change it on the same GHL contact.
//  - "pipeline": put every affiliate in the GHL pipeline whose name contains "Affiliate", in the stage that matches where they are.
//    Does nothing until that pipeline exists in GHL.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SB_KEY = (() => { try { return (JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>)["default"]; } catch { return undefined; } })() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, SB_KEY, { auth: { persistSession: false } });
const TOKEN = Deno.env.get("GHL_TOKEN") ?? "";
const GHL = "https://services.leadconnectorhq.com", LOC = "DcXn1H0ccRxDbSm6mqRC";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const DAY = 864e5;

async function ghl(method: string, path: string, body?: unknown) {
  const r = await fetch(GHL + path, { method, headers: { Authorization: "Bearer " + TOKEN, Version: "2021-07-28", Accept: "application/json", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!r.ok) throw new Error(`GHL ${r.status}: ${String(j?.message ?? t).slice(0, 200)}`);
  return j;
}
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let k = 0; k < a.length; k++) d |= a.charCodeAt(k) ^ b.charCodeAt(k); return d === 0; }

// Same stages the marketing function tags contacts with.
function stageOf(a: any) {
  const quiet = (Date.now() - new Date(a.last_referral_at ?? a.created_at).getTime()) / DAY >= 30;
  return quiet ? "quiet" : a.funded > 0 ? "earning" : a.referrals > 0 ? "first" : "new";
}
const STAGE_NAME: Record<string, RegExp> = { new: /new/i, first: /first|referr/i, earning: /earn|fund/i, quiet: /quiet|inactive/i };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  const { data: cfg } = await db.from("app_config").select("value").eq("key", "mkt_cron_token").maybeSingle();
  if (!cfg?.value || !same(req.headers.get("x-tbf-token") ?? "", cfg.value)) return json({ error: "Not allowed" }, 401);
  if (!TOKEN) return json({ ok: false, error: "GHL token is not set" });
  let i: Record<string, unknown> = {};
  try { i = await req.json(); } catch { /* empty */ }
  const action = String(i.action ?? "");

  try {
    if (action === "email") {
      const email = String(i.email ?? "").toLowerCase();
      // Only ever sets a contact to the email the portal already holds for that partner.
      const { data: p } = await db.from("partners").select("email").eq("email", email).maybeSingle();
      const { data: c } = await db.from("mkt_contacts").select("contact_id").eq("email", email).maybeSingle();
      if (!p || !c?.contact_id) return json({ ok: true, updated: false });
      await ghl("PUT", `/contacts/${c.contact_id}`, { email });
      return json({ ok: true, updated: true });
    }

    if (action === "pipeline") {
      const pl = await ghl("GET", `/opportunities/pipelines?locationId=${LOC}`);
      const pipe = (pl?.pipelines ?? []).find((x: any) => /affiliate/i.test(x.name ?? ""));
      if (!pipe) return json({ ok: true, pipeline: false, found: (pl?.pipelines ?? []).map((x: any) => x.name) });
      const stages = (pipe.stages ?? []) as { id: string; name: string }[];
      if (!stages.length) return json({ ok: true, pipeline: pipe.name, error: "Pipeline has no stages" });
      const stageId = (k: string) => (stages.find((s) => STAGE_NAME[k].test(s.name)) ?? stages[0]).id;
      const { data: affs } = await db.rpc("mkt_affiliates");
      const { data: contacts } = await db.from("mkt_contacts").select("email, contact_id");
      const { data: placed } = await db.from("mkt_pipeline").select("*");
      const cid = new Map((contacts ?? []).map((r: any) => [r.email, r.contact_id]));
      const cur = new Map((placed ?? []).map((r: any) => [r.email, r]));
      const report = { ok: true, pipeline: pipe.name, added: 0, moved: 0, same: 0, waiting: 0, errors: [] as string[] };
      for (const a of (affs ?? []) as any[]) {
        const email = String(a.email).toLowerCase(), contactId = cid.get(email), want = stageId(stageOf(a)), have = cur.get(email);
        if (!contactId) { report.waiting++; continue; } // the marketing run makes the contact first
        if (have?.stage_id === want) { report.same++; continue; }
        try {
          const name = `${a.first ?? ""} ${a.last ?? ""}`.trim() || email;
          let oppId = have?.opp_id as string | undefined;
          if (oppId) { await ghl("PUT", `/opportunities/${oppId}`, { pipelineId: pipe.id, pipelineStageId: want }); report.moved++; }
          else {
            const r = await ghl("POST", "/opportunities/upsert", { locationId: LOC, pipelineId: pipe.id, pipelineStageId: want, contactId, name, status: "open" });
            oppId = r?.opportunity?.id ?? r?.id; report.added++;
          }
          await db.from("mkt_pipeline").upsert({ email, opp_id: oppId ?? null, stage_id: want, updated_at: new Date().toISOString() });
        } catch (e) { report.errors.push(`${a.code}: ${(e as Error).message}`); }
      }
      return json(report);
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) { return json({ ok: false, error: (e as Error).message }); }
});
