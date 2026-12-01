// push-send: sends a Web Push pop-up to every phone/browser a member of staff has turned notifications on for.
// Only signed-in Trinity Mark accounts may call it. VAPID keys: Edge Function secrets, else the locked server_secrets table.
// Needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:admin@yourdomain).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function setting(db: ReturnType<typeof createClient>, name: string, fallback = "") {
  const v = Deno.env.get(name); if (v) return v;
  const { data } = await db.from("server_secrets").select("value").eq("name", name).maybeSingle();
  return (data && data.value) || fallback;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const pub = await setting(db, "VAPID_PUBLIC_KEY"), priv = await setting(db, "VAPID_PRIVATE_KEY"), subject = await setting(db, "VAPID_SUBJECT", "mailto:admin@trinitymark.co");
  if (!pub || !priv) return json({ ok: false, error: "Push is not set up (VAPID keys missing)" }, 503);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!who || !who.user) return json({ ok: false, error: "Sign in first" }, 401);
  const { data: me } = await db.from("profiles").select("person_key").eq("user_id", who.user.id).maybeSingle();
  if (!me) return json({ ok: false, error: "No staff account" }, 403);

  let input: { to?: string; title?: string; body?: string; url?: string } = {};
  try { input = await req.json(); } catch (_) { return json({ ok: false, error: "Send JSON" }, 400); }
  if (!input.to || !input.title) return json({ ok: false, error: "Missing person or title" }, 400);
  const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").ilike("person_key", String(input.to));
  if (!subs || !subs.length) return json({ ok: true, sent: 0, skipped: "No phone subscribed for " + input.to });

  webpush.setVapidDetails(subject, pub, priv);
  const payload = JSON.stringify({ title: String(input.title).slice(0, 120), body: String(input.body || "").slice(0, 200), url: String(input.url || "/") });
  let sent = 0; const gone: number[] = [];
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); sent++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) gone.push(s.id); }
  }));
  if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
  return json({ ok: true, sent, removed: gone.length });
});
