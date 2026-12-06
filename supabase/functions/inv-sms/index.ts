// inv-sms: texts invited guests their personal invitation link (invitation events, e.g. CRDB BMC 2026).
// Called by TMS Event Control with { event, ids } and the staff member's sign-in token. Only office staff
// (a signed-in user with a profile) can send, and only to guests of that event, using the event's own
// message (inv_events.sms_text, with {name} and {link}). Sender name: TEXTIFY_SENDER (TMS).
// Textify confirms a batch was accepted but gives no per-message delivery report, so the best status is "sent".
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const TEXTIFY = "https://portal.textify.africa/api/v1/messages";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const MAX_IDS = 300, BATCH = 50;

// Tanzanian numbers in the 07xx / 06xx form Textify accepts; other countries keep their full digits.
function local(phone: string) {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("255") && d.length === 12) return "0" + d.slice(3);
  if (d.length === 9) return "0" + d;
  return d;
}
const valid = (n: string) => /^0[67]\d{8}$/.test(n) || (n.length >= 10 && n.length <= 15 && !n.startsWith("0"));
// Plain GSM characters only, so each SMS stays one cheap part where possible.
const gsm = (s: string) => String(s || "").replace(/[·•–—]/g, "-").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E\n]/g, "");

async function setting(db: ReturnType<typeof createClient>, name: string, fallback = "") {
  const v = Deno.env.get(name); if (v) return v;
  const { data } = await db.from("server_secrets").select("value").eq("name", name).maybeSingle();
  return (data && data.value) || fallback;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Staff only: a valid sign-in that belongs to an office profile.
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!who || !who.user) return json({ ok: false, error: "Please sign in again" }, 401);
  const { data: me } = await db.from("profiles").select("person_key").eq("user_id", who.user.id).maybeSingle();
  if (!me) return json({ ok: false, error: "Not allowed" }, 403);

  let input: { event?: string; ids?: string[]; dry?: boolean } = {};
  try { input = await req.json(); } catch (_) { return json({ ok: false, error: "Send JSON" }, 400); }
  const ids = Array.isArray(input.ids) ? [...new Set(input.ids.map(String))] : [];
  if (!input.event || !ids.length) return json({ ok: false, error: "Choose the guests to text" }, 400);
  if (ids.length > MAX_IDS) return json({ ok: false, error: `At most ${MAX_IDS} guests per send` }, 400);

  // The invitation tables live in schema `inv` (not exposed): read and write through the two inv_sms_* functions.
  const { data: tg, error } = await db.rpc("inv_sms_targets", { p_event: input.event, p_ids: ids });
  if (error) return json({ ok: false, error: error.message }, 500);
  if (!tg || !tg.found) return json({ ok: false, error: "Event not found" }, 404);
  const guests: { id: string; token: string; full_name: string; title: string; phone: string }[] = tg.guests || [];
  const mark = (pids: string[], status: string, err = "", ref = "") => db.rpc("inv_sms_mark", { p_ids: pids, p_status: status, p_error: err, p_ref: ref });

  const base = (await setting(db, "INV_BASE_URL", "https://trinityssite.vercel.app")).replace(/\/+$/, "");
  const text = tg.sms_text || "Dear {name}, you are invited. Please confirm your attendance: {link}";
  const out: { id: string; receiver: string; content: string }[] = [], bad: string[] = [];
  guests.forEach(g => {
    const n = local(g.phone || "");
    if (!valid(n)) { bad.push(g.id); return; }
    // {name} is the full name (no title), exactly as TMS Event Control previews and counts it.
    const name = String(g.full_name || "").trim() || "Guest";
    out.push({ id: g.id, receiver: n, content: gsm(text.replaceAll("{name}", name).replaceAll("{link}", base + "/bmc26/" + g.token)) });
  });
  if (input.dry) return json({ ok: true, dry: true, would_send: out.length, invalid: bad.length, sample: out[0] && out[0].content });

  if (bad.length) await mark(bad, "failed", "No valid phone number");
  if (!out.length) return json({ ok: true, sent: 0, failed: bad.length });

  const key = await setting(db, "TEXTIFY_API_KEY"), SENDER = await setting(db, "TEXTIFY_SENDER", "TMS");
  if (!key) return json({ ok: false, error: "SMS is not set up" }, 503);

  let sent = 0, failed = bad.length; const errors: string[] = [];
  for (let i = 0; i < out.length; i += BATCH) {
    const part = out.slice(i, i + BATCH), pids = part.map(p => p.id);
    let ok = false, why = "";
    try {
      const r = await fetch(TEXTIFY, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ sender_name: SENDER, is_scheduled: false, messages: part.map(p => ({ receiver: p.receiver, content: p.content })) }) });
      const raw = await r.text(); let body: unknown = raw; try { body = JSON.parse(raw); } catch (_) { /* not JSON */ }
      ok = r.status >= 200 && r.status < 300 && !(body && typeof body === "object" && (body as Record<string, unknown>).success === false);
      if (!ok) why = String(typeof body === "string" ? body : JSON.stringify(body)).slice(0, 300);
    } catch (e) { why = String((e as Error).message || e).slice(0, 300); }
    const at = new Date().toISOString();
    if (ok) { sent += part.length; await mark(pids, "sent", "", "textify " + at); }
    else { failed += part.length; errors.push(why); await mark(pids, "failed", why || "SMS service refused"); }
  }
  return json({ ok: failed === 0, sent, failed, errors: errors.slice(0, 3) });
});
