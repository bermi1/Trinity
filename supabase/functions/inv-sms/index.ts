// inv-sms: texts invited guests their personal invitation link (invitation events, e.g. CRDB BMC 2026).
// Called by TMS Event Control with { event, ids } and the staff member's sign-in token. Only office staff
// (a signed-in user with a profile) can send, and only to guests of that event, using the event's own
// message (sms_text, with {name} and {link}). Sender name: TEXTIFY_SENDER (TMS).
// channel "whatsapp": the approved Textify template (wa_template_id) with parameters [name, link].
// channel "voice": a Textify call-out that reads voice_text aloud ({name} per guest, {caller} = the CRDB
// person introducing the call); start false (default) only prepares it as a draft to start later.
// Textify can report delivery by webhook (set in its portal); until that is connected the status here is "sent".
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

  let input: { event?: string; ids?: string[]; dry?: boolean; channel?: string; start?: boolean } = {};
  try { input = await req.json(); } catch (_) { return json({ ok: false, error: "Send JSON" }, 400); }
  const ids = Array.isArray(input.ids) ? [...new Set(input.ids.map(String))] : [];
  if (!input.event || !ids.length) return json({ ok: false, error: "Choose the guests to text" }, 400);
  const channel = input.channel === "whatsapp" || input.channel === "voice" ? input.channel : "sms";
  if (ids.length > (channel === "voice" ? 2000 : MAX_IDS)) return json({ ok: false, error: `At most ${MAX_IDS} guests per send` }, 400);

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
  if (channel !== "sms") return broadcast(db, channel, tg, guests, base, !!input.start, !!input.dry, input.event!);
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

// WhatsApp and voice broadcasts (Textify docs: POST /messages with channel "whatsapp"; POST /voice/callouts/send).
// deno-lint-ignore no-explicit-any
async function broadcast(db: any, channel: string, tg: any, guests: { id: string; token: string; full_name: string; phone: string }[], base: string, start: boolean, dry: boolean, event: string) {
  const ok = guests.filter(g => valid(local(g.phone || ""))), bad = guests.filter(g => !ok.includes(g)).map(g => g.id);
  const name = (g: { full_name: string }) => String(g.full_name || "").trim() || "Guest";
  const key = await setting(db, "TEXTIFY_API_KEY"), SENDER = await setting(db, "TEXTIFY_SENDER", "TMS");
  const mark = (pids: string[], status: string) => pids.length ? db.rpc("inv_bc_mark", { p_ids: pids, p_channel: channel, p_status: status }) : null;
  const call = async (path: string, body: unknown) => {
    const r = await fetch(TEXTIFY.replace("/messages", path), { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
    // deno-lint-ignore no-explicit-any
    const raw = await r.text(); let b: any = raw; try { b = JSON.parse(raw); } catch (_) { /* not JSON */ }
    return { ok: r.status >= 200 && r.status < 300 && !(b && b.success === false), status: r.status, body: b };
  };
  if (channel === "whatsapp") {
    if (!tg.wa_template_id) return json({ ok: false, error: "Add the approved WhatsApp template id first (Textify portal, WhatsApp section)" }, 400);
    if (dry) return json({ ok: true, dry: true, would_send: ok.length, invalid: bad.length });
    if (!key) return json({ ok: false, error: "WhatsApp is not set up" }, 503);
    await mark(bad, "failed");
    let sent = 0, failed = bad.length; const errors: string[] = [];
    for (let i = 0; i < ok.length; i += BATCH) {
      const part = ok.slice(i, i + BATCH);
      const r = await call("/messages", { channel: "whatsapp", template_id: tg.wa_template_id, whatsapp_source: "default", messages: part.map(g => ({ receiver: local(g.phone), template_params: [name(g), base + "/bmc26/" + g.token] })) }).catch(e => ({ ok: false, status: 0, body: String(e) }));
      if (r.ok) { sent += part.length; await mark(part.map(g => g.id), "sent"); }
      else { failed += part.length; errors.push(JSON.stringify(r.body).slice(0, 300)); await mark(part.map(g => g.id), "failed"); }
    }
    return json({ ok: failed === 0, sent, failed, errors: errors.slice(0, 3) });
  }
  // Voice: one call-out; Textify fills {name} per person. {caller} is the same for everyone, so it is filled here.
  const text = String(tg.voice_text || "");
  if (!text.includes("{name}")) return json({ ok: false, error: "The voice message needs {name}" }, 400);
  if (text.includes("{caller}") && !tg.voice_caller) return json({ ok: false, error: "Add the name of the CRDB person introducing the call" }, 400);
  const message = text.replaceAll("{caller}", tg.voice_caller || "");
  if (dry) return json({ ok: true, dry: true, would_call: ok.length, invalid: bad.length, sample: message.replaceAll("{name}", name(ok[0] || { full_name: "Guest" })) });
  if (!key) return json({ ok: false, error: "Voice is not set up" }, 503);
  // The same people and message give the same reference, so a retry never calls anyone twice.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ok.map(g => g.id).sort().join(",") + "|" + message + "|" + start));
  const reference = event + "-voice-" + Array.from(new Uint8Array(digest)).slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
  const r = await call("/voice/callouts/send", { name: "CRDB BMC 2026 reminder", language: tg.voice_lang === "en" ? "en" : "sw", reference, message, start, caller_name: SENDER,
    recipients: ok.map(g => ({ to: local(g.phone), vars: { name: name(g).slice(0, 100) } })) }).catch(e => ({ ok: false, status: 0, body: String(e) }));
  await mark(bad, "failed");
  if (!r.ok) return json({ ok: false, error: "Voice service: " + JSON.stringify(r.body).slice(0, 300) }, 502);
  await mark(ok.map(g => g.id), start ? "calling" : "prepared");
  const d = r.body && r.body.data, co = d && d.call_out;
  return json({ ok: true, prepared: !start, added: d ? d.added : ok.length, skipped: d ? d.skipped : [], callout: co && { id: co.id, status: co.status, reserved: co.reserved }, failed: bad.length });
}
