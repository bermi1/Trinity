// daily-summary: each evening (23:00) texts the General Manager and the Boss the day's short summary (two SMS
// at most) and the link to the float report in the app. Sender name: TEXTIFY_SENDER (TMS).
// Called by a pg_cron job with the x-cron-key header (DAILY_SUMMARY_TOKEN in server_secrets); nobody else can run it.
// Figures follow the app's own rules (floatBook / floatDay / cashEntries in src/logic/finance.js).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const TEXTIFY = "https://portal.textify.africa/api/v1/messages";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const local = (p: string) => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("255") && d.length === 12 ? "0" + d.slice(3) : d.length === 9 ? "0" + d : d; };
// Short money: 1.2M, 450K, 900.
const m = (n: number) => { const a = Math.abs(n), s = n < 0 ? "-" : ""; return s + (a >= 1e6 ? (Math.round(a / 1e5) / 10) + "M" : a >= 1e3 ? Math.round(a / 1e3) + "K" : String(Math.round(a))); };
const tzDay = (d = new Date()) => new Date(d.getTime() + 3 * 36e5).toISOString().slice(0, 10); // East Africa Time
type Rec = Record<string, any>;

async function setting(db: ReturnType<typeof createClient>, name: string, fallback = "") {
  const v = Deno.env.get(name); if (v) return v;
  const { data } = await db.from("server_secrets").select("value").eq("name", name).maybeSingle();
  return (data && data.value) || fallback;
}

export function figures(c: { reqs: Rec[]; float: Rec; petty: Rec; ledger: Rec[]; invoices: Rec[]; attendance: Rec[]; reports: Rec[]; staff: Rec[] }, D: string) {
  const reqs = c.reqs, petty = (c.petty && c.petty.entries) || [], grants = (c.float && c.float.grants) || [];
  const paidReq = reqs.filter(r => r.st === "paid" && r.paidOn && !r.paidOutside);
  // Float book: grants in; paid requests, their charges, daily expenses and their charges out; change returned in.
  const L: { at: string; amt: number; dir: string }[] = [];
  grants.forEach((g: Rec) => L.push({ at: g.at, amt: +g.amt || 0, dir: "in" }));
  paidReq.forEach(r => {
    L.push({ at: r.paidOn, amt: +(r.paidAmt || r.amt) || 0, dir: "out" });
    if (r.payFee > 0) L.push({ at: r.paidOn, amt: +r.payFee, dir: "out" });
    const rc = r.rec; if (rc && rc.st === "ok" && rc.back > 0) L.push({ at: rc.okAt || rc.at || r.paidOn, amt: +rc.back, dir: "in" });
  });
  const exp = petty.filter((e: Rec) => e.dir === "out" && !e.req && !e.void);
  exp.forEach((e: Rec) => { L.push({ at: e.at, amt: +e.amt || 0, dir: "out" }); if (e.fee > 0) L.push({ at: e.at, amt: +e.fee, dir: "out" }); });
  const start = grants.reduce((a: string, g: Rec) => (!a || g.at < a ? g.at : a), "");
  const sg = (l: { amt: number; dir: string }) => (l.dir === "in" ? 1 : -1) * l.amt;
  const floatBal = grants.length ? L.filter(l => l.at >= start && l.at <= D).reduce((a, l) => a + sg(l), 0) : null;
  // Cash book: client payments, paid requests (+charges), Finance's entries (+charges), daily expenses (+charges), change returned.
  let book = 0;
  c.invoices.forEach(i => (i.payments || []).filter((p: Rec) => p.ok && /^\d{4}-/.test(p.at || "") && p.at <= D).forEach((p: Rec) => { book += +p.amt || 0; }));
  L.filter(l => l.at <= D).forEach(l => { book += sg(l); });
  grants.filter((g: Rec) => g.at <= D).forEach((g: Rec) => { book -= +g.amt || 0; }); // float grants are not cash book entries
  c.ledger.filter(l => (l.at || "") <= D).forEach(l => { book += (l.dir === "in" ? 1 : -1) * (+l.amt || 0); if (l.fee > 0) book -= +l.fee; });
  const today = reqs.filter(r => r.at === D);
  const approved = reqs.filter(r => r.st === "approved");
  const paidToday = paidReq.filter(r => r.paidOn === D);
  const staff = c.staff.filter(s => !s.left && !s.off && !s.inactive).length;
  const att = c.attendance.filter(a => a.date === D && a.in);
  return {
    reqs: today.length, reqAmt: today.reduce((a, r) => a + (+r.amt || 0), 0),
    approved: approved.length, approvedAmt: approved.reduce((a, r) => a + (+r.amt || 0), 0),
    paid: paidToday.length, paidAmt: paidToday.reduce((a, r) => a + (+(r.paidAmt || r.amt) || 0), 0),
    expAmt: exp.filter((e: Rec) => e.at === D).reduce((a: number, e: Rec) => a + (+e.amt || 0), 0),
    floatBal, book, inn: att.length, staff, late: att.filter(a => String(a.in) > "08:30").length,
    reports: c.reports.filter(r => r.at === D).length,
  };
}

// The evening summary as before (two SMS at most, 306 characters): the day in short, then the float report link.
export const APP = "https://trinityssite.vercel.app/?go=float";
export function message(f: ReturnType<typeof figures>, D: string, projects = 0, corrected = false) {
  const [, mo, d] = D.split("-"), MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return [
    `TMS360 daily summary ${+d} ${MON[+mo - 1]}${corrected ? " (corrected)" : ""}`,
    `Requests: ${f.reqs} (TZS ${m(f.reqAmt)})`,
    // Approved = paid today + approved and still waiting ("to pay" alone read 0 on a day everything approved was paid).
    `Approved: ${f.paid + f.approved} (${f.paid} paid, ${f.approved} to pay, TZS ${m(f.approvedAmt)})`,
    `Given out: ${f.paid} (TZS ${m(f.paidAmt)})`,
    `Expenses: TZS ${m(f.expAmt)}`,
    `Float balance: ${f.floatBal == null ? "not set" : "TZS " + m(f.floatBal)}`,
    // Cash book line left out for now (it read low when a float from the boss was not entered in the cash book).
    `Attendance: ${f.inn}/${f.staff} in${f.late ? ", " + f.late + " late" : ""}`,
    `Daily reports: ${f.reports}`,
    `Ongoing projects: ${projects}`,
    `Float report: ${APP}`,
  ].join("\n");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = await setting(db, "DAILY_SUMMARY_TOKEN");
  if (!token || req.headers.get("x-cron-key") !== token) return json({ ok: false, error: "Not allowed" }, 401);
  let input: { date?: string; dry?: boolean; to?: string[]; corrected?: boolean } = {};
  try { input = await req.json(); } catch (_) { /* empty body */ }
  const D = /^\d{4}-\d{2}-\d{2}$/.test(input.date || "") ? input.date! : tzDay();

  // The server returns at most 1000 rows per request: read every row, page by page, in a fixed order.
  const rows: { collection: string; id: string; data: unknown }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("app_records").select("collection,id,data").in("collection", ["reqs", "float", "petty", "ledger", "invoices", "attendance", "reports", "staff", "projects"]).order("collection").order("id").range(from, from + 999);
    if (error) return json({ ok: false, error: error.message }, 500);
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const list = (k: string) => (rows || []).filter(r => r.collection === k && r.id !== "*").map(r => r.data as Rec);
  const one = (k: string) => { const r = (rows || []).find(x => x.collection === k && x.id === "*"); return (r && r.data) || {}; };
  const f = figures({ reqs: list("reqs"), float: one("float"), petty: one("petty"), ledger: list("ledger"), invoices: list("invoices"), attendance: list("attendance"), reports: list("reports"), staff: list("staff") }, D);
  const projects = list("projects").filter(p => p.st === "on").length;
  const content = message(f, D, projects, !!input.corrected);
  if (input.dry) return json({ ok: true, dry: true, figures: f, content, chars: content.length });

  const keys = input.to && input.to.length ? input.to : ["GOM", "TH"];
  const { data: ppl } = await db.from("profiles").select("person_key, phone").in("person_key", keys).eq("is_demo", false);
  const seen = new Set<string>(), messages: { receiver: string; content: string }[] = [];
  (ppl || []).forEach(p => { const n = local(p.phone || ""); if (n && !seen.has(n)) { seen.add(n); messages.push({ receiver: n, content }); } });
  if (!messages.length) return json({ ok: false, error: "No phone numbers for " + keys.join(", ") });
  const key = await setting(db, "TEXTIFY_API_KEY"), SENDER = await setting(db, "TEXTIFY_SENDER", "TMS");
  if (!key) return json({ ok: false, error: "SMS is not set up" }, 503);
  const r = await fetch(TEXTIFY, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender_name: SENDER, is_scheduled: false, messages }) });
  const raw = await r.text(); let body: unknown = raw; try { body = JSON.parse(raw); } catch (_) { /* not JSON */ }
  const ok = r.status >= 200 && r.status < 300;
  return json({ ok, status: r.status, sent: messages.length, chars: content.length, textify: body }, ok ? 200 : 502);
});
