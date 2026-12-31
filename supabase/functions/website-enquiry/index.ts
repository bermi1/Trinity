// website-enquiry: the contact form on the public website (/website/contact/) posts here.
// No sign-in: deploy with verify_jwt off (`supabase functions deploy website-enquiry --no-verify-jwt`).
// It checks the fields, drops bots (hidden "website" field, too fast, too long), limits each visitor
// to a few enquiries an hour, saves the enquiry in public.website_enquiries with the service role,
// then texts the GM through Textify ("New website enquiry: <name>, <phone>, <short message>").
// The Textify key and sender come from the same setting() helper as staff-sms.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const TEXTIFY = "https://portal.textify.africa/api/v1/messages";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const local = (p: string) => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("255") && d.length === 12 ? "0" + d.slice(3) : d.length === 9 ? "0" + d : d; };
const gsm = (s: string) => String(s || "").replace(/[·•–—]/g, "-").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E\n]/g, "");
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);

const LIMIT = { perHour: 5, maxBody: 20000, minMs: 2500 };

async function setting(db: ReturnType<typeof createClient>, name: string, fallback = "") {
  const v = Deno.env.get(name); if (v) return v;
  const { data } = await db.from("server_secrets").select("value").eq("name", name).maybeSingle();
  return (data && data.value) || fallback;
}

async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  if (Number(req.headers.get("content-length") || 0) > LIMIT.maxBody) return json({ ok: false, error: "Message too long" }, 413);

  let raw = "";
  try { raw = await req.text(); } catch (_) { return json({ ok: false, error: "Could not read the form" }, 400); }
  if (raw.length > LIMIT.maxBody) return json({ ok: false, error: "Message too long" }, 413);
  let f: Record<string, unknown> = {};
  try { f = JSON.parse(raw); } catch (_) { return json({ ok: false, error: "Send JSON" }, 400); }

  // Bots: the hidden field is filled, or the form came back faster than a person can type. Pretend it worked.
  if (clean(f.website, 200)) return json({ ok: true });
  const took = Number(f.took || 0);
  if (took && took < LIMIT.minMs) return json({ ok: true });

  const name = clean(f.name, 120), company = clean(f.company, 160), page = clean(f.page, 300);
  let phone = clean(f.phone, 40), email = clean(f.email, 160).toLowerCase(), message = clean(f.message, 4000);
  // The form has one "Phone or email" field: sort it here too, in case the page sent it as one value.
  const reach = clean(f.reach, 160);
  if (reach && !phone && !email) { if (reach.includes("@")) email = reach.toLowerCase(); else phone = reach; }

  const errors: string[] = [];
  if (name.length < 2) errors.push("Please add your name.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push("That email address doesn't look right.");
  if (phone && phone.replace(/\D/g, "").length < 7) errors.push("That phone number looks too short.");
  if (!phone && !email) errors.push("Please add a phone number or email so we can reply.");
  if ((message.match(/https?:\/\//gi) || []).length > 3) errors.push("Please send fewer links.");
  if (errors.length) return json({ ok: false, error: errors.join(" ") }, 422);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Rate check: a few enquiries an hour from one address. Only a salted hash of the address is kept.
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim();
  const salt = Deno.env.get("ENQUIRY_SALT") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const ip_hash = ip ? await sha256(salt + "|" + ip) : null;
  if (ip_hash) {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("website_enquiries").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("created_at", since);
    if ((count || 0) >= LIMIT.perHour) return json({ ok: false, error: "We've already received several messages from you this hour. Please WhatsApp or call us instead." }, 429);
  }

  const { data: row, error } = await db.from("website_enquiries")
    .insert({ name, phone: phone || null, email: email || null, company: company || null, message: message || null, page: page || null, ip_hash })
    .select("id").single();
  if (error) { console.error("insert failed", error.message); return json({ ok: false, error: "We couldn't save your message. Please WhatsApp or email us instead." }, 500); }

  // One SMS to the GM. A failed text never fails the enquiry: it is already saved.
  let sms: unknown = "skipped";
  try {
    const key = await setting(db, "TEXTIFY_API_KEY"), SENDER = await setting(db, "TEXTIFY_SENDER", "Textify");
    const { data: gm } = await db.from("profiles").select("phone").eq("person_key", "GOM").maybeSingle();
    if (key && gm && gm.phone) {
      const first = (clean(f.summary, 300) || message).replace(/\s+/g, " ").trim();
      const short = first.length > 90 ? first.slice(0, 87) + "..." : first;
      const text = gsm(["New website enquiry: " + name, phone || email, short].filter(Boolean).join(", ")).slice(0, 320);
      const r = await fetch(TEXTIFY, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ sender_name: SENDER, is_scheduled: false, messages: [{ receiver: local(gm.phone), content: text }] }) });
      sms = r.status;
      if (r.status < 200 || r.status >= 300) console.error("textify", r.status, await r.text());
    } else console.error("SMS not sent:", !key ? "TEXTIFY_API_KEY missing" : "no phone for GOM");
  } catch (e) { console.error("sms failed", String(e)); }

  return json({ ok: true, id: row.id, sms });
});
