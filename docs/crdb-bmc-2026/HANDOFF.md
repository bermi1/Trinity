# CRDB Branch Managers Conference 2026: handoff

This is the working state of the **CRDB NI MIMI** invitation system as of the evening of **Mon 7 Dec 2026**. Any account or session can pick up from here.

The system is built on top of the live **Trinity Mark 360** app. **Golden rule:** never change or break existing Trinity code. All invitation work lives in its own `inv` schema, its own `src/inv/` folder and its own HTML entry points.

> This file holds no secrets and no personal phone numbers or emails. Keys live in Supabase (`server_secrets`). Guest data lives in the database.

### Owner's standing rules (read first)

- **Never send email from the owner's personal Gmail.** The owner allowed it once, for one email, and it must not happen again unless they say so for that exact email.
- **Only merge a PR when the owner asks or says "go".**
- Credits are tight: work in small, careful steps and leave the existing Trinity system untouched.
- Voice calls only between **07:00 and 21:00 EAT**. Textify refuses calls outside those hours.

---

## 0. Where we are right now (7 Dec, 21:00)

| Item | State |
|---|---|
| Real event `crdb-bmc-2026` | **562 guests** imported from the Excel, every guest has 2 tickets. **Rehearsal is OFF** (live). |
| Invitation SMS | **Sent to 513 numbers**: 510 bulk, plus Thadeo, Godfrey (GM) and the owner. |
| Not reached by SMS | **48 guests**: 16 with no phone, 4 with invalid numbers, 28 foreign numbers (Burundi, DRC, Dubai). A PDF list was given to the owner. |
| Committee | In the real event and texted, apart from Gerald, who has only a landline. |
| Email | Thadeo got his official email (via Gmail, with explicit permission). **The 556 Outlook `.eml` emails are ready in a zip** (section 6). The owner sends them from Outlook at home. |
| Voice | **Works.** Test calls answered (section 4). Not yet broadcast to all guests: the credit is too low. |
| WhatsApp | Still blocked: needs an approved template. |

## 1. Event facts

| | |
|---|---|
| Event | CRDB Bank Branch Managers Conference 2026 |
| Theme | CRDB NI MIMI · One Team · One Ambition · One Future |
| Conference | Thu 10 – Fri 11 Dec 2026 · Main Hall, **Mt Meru Hotel, Arusha** |
| Cocktail party | Fri 11 Dec 2026 · The Hub, Arusha |
| Passes per guest | `conference` + `cocktail` |
| Organiser | Trinity Mark Solutions (event experience) · Bermi Techs (technology) |

## 2. Live URLs (site: `https://trinityssite.vercel.app`)

| Route | What it is | Entry file |
|---|---|---|
| `/bmc26/:token` (also `/i/:token`) | Guest invitation: confirm or decline, then the passes appear at once | `invite.html` → `src/inv/guest/` |
| `/crdb-bmc-2026` (also `/crdb`) | CRDB client portal: dashboard, guest list, PDF downloads | `crdb.html` → `src/inv/portal/` |
| `/crdb-bmc-2026/control`, `/tms/events` | Trinity control room: import, SMS, broadcast, email, guests | `control.html` → `src/inv/control/` |
| `/crdb-bmc-2026/scan` | Door scanner (camera QR scan) | `control.html` → `Scanner.jsx` |

The routes are defined in `vercel.json` under `rewrites`.

## 3. Backend (Supabase project `mvjodqspewbjyroygsre`)

- **Schema `inv`** (tables: events, guests, tickets, scans, portal users and so on). The client never touches it directly. Everything goes through `public.inv_*` SECURITY DEFINER RPCs:
  `inv_open, inv_answer, inv_event_get, inv_event_save, inv_guests_add, inv_guests_list, inv_guests_update, inv_guest_remove, inv_tickets_list, inv_scan, inv_scans_list, inv_clear_scans, inv_stats, inv_email_batch_add, inv_portal_login, inv_portal_logout, inv_portal_set_user, inv_portal_guests, inv_portal_stats`
- **`inv.guests` columns:** id, event_id, token, full_name, title, phone, email, org, branch, zone, category, passes, rsvp, rsvp_at, rsvp_note, opened_at, sms_status/at/ref/error, email_status/at, wa_status/at, voice_status/at.
  - `title` is **empty** for the real import. Job titles come from the Excel (`job`) and are used in the emails.
  - The Excel **group** (Committee, Directors and so on) is **not stored** in the DB. It is in the Excel export `all/guests.json`.
- **Token:** the trigger `inv.guest_defaults` creates a 10-character token on insert.
- **Tickets:** `inv.make_tickets(guest_id)` builds the tickets from `guests.passes`. If you insert by SQL, set `passes = array['conference','cocktail']`, then call `make_tickets`. It works inside a CTE right after the insert.
- **Outbound HTTP from SQL:**
  1. Call `net.http_post` / `net.http_get`, which returns an id.
  2. After a short `pg_sleep(3)`, read `net._http_response where id = …`.
  3. Keep each `pg_sleep` under 60 seconds, because the MCP call times out.
- Destructive SQL (DELETE) needs the owner to click approve. It has timed out twice.
- **Migrations**, in order, under `supabase/migrations/`: `20261206000000_invitations.sql`, `…100000_invitations_own_schema.sql`, `…200000_invitations_broadcast.sql`, `…300000_invitations_dates.sql`.
- **Edge function** `inv-sms` sends the invitation SMS through Textify. `{name}` is the `full_name`.

### Events in the database

| event_id | Purpose | State |
|---|---|---|
| `crdb-bmc-2026` | **Real event** | 562 guests, rehearsal **OFF** |
| `crdb-bmc-2026-test` | Test event | Earlier testers plus the committee. **Do not use its links any more.** |

**SMS text (both events). Keep the plain hyphen:** an en dash makes the SMS Unicode, which costs about 3×.
`Dear {name}, you are invited to the CRDB Bank Branch Managers Conference, 10-11 Dec 2026, at Mount Meru Hotel, Arusha. Confirm: {link}`

## 4. Messaging (Textify, `https://portal.textify.africa/api/v1`)

Key: `server_secrets.TEXTIFY_API_KEY`. Sender: `TEXTIFY_SENDER` (TMS). Auth header: `Bearer <key>`.

### SMS ✅
`POST /messages` with body `{sender_name, is_scheduled:false, messages:[{receiver, content}]}`.

### Voice call ✅ (working since 7 Dec)

- **Send:** `POST /voice/callouts/send`.
  - Required: `name`, `recipients: [{to}]`, `message` (500 characters or fewer).
  - Optional: `language` `en|sw`, `caller_name` (**required on the shared number**, use `TMS`), `reference` (must be unique), `offer_opt_out`, `max_tries`, `retry_gap_sec`, `pace_per_min`, `starts_at`.
- **Results:** `GET /voice/callouts/{id}/recipients` returns status, result `ANSWERED`, and `answered_seconds`. Check it about 50 seconds after sending.
- **Quote:** `POST /voice/callouts/quote` with `{people, longest_text, offer_opt_out, language, caller_name}`.
- **Limits:**
  - Tanzanian numbers only.
  - No calls 21:00–07:00.
  - **There is no speed setting in the API.**
  - Each call starts with Textify's own "This is a message from TMS." That needs our own caller name or number to change.
- **Cost:** about 100 TSh per call, so about **51,000 TSh for all guests**. The balance was about **9,700 TSh**: top up before a full broadcast.
- **Approved script (7 Dec, takes about 31 seconds):**
  > "Hello, good evening. I am calling from CRDB Bank. You are invited to the CRDB Branch Managers Conference, on the tenth and eleventh of December, at Mount Meru Hotel, Arusha. We have sent you a text message with your personal invitation link. Please open that message, and confirm your attendance, to receive your entry pass. Thank you, and see you in Arusha. CRDB ni mimi!"
  - The short sentences make it sound quicker.
  - "Hello, good evening" gives a buffer while the person says hello.
  - In the morning, change "good evening" to "good morning" / "good day".
- **Tests on 7 Dec:**
  - Thadeo, the owner and the GM: answered. The GM hung up after 11 seconds.
  - Kiondo, Tupeligwe, Alma: all answered, 31–32 seconds, the full message.
  - The owner again: answered, 31 seconds.

### WhatsApp ⛔
Only **approved templates** can be sent, even on the shared number. `GET /templates?channel=whatsapp` returns 0. Create and approve a template in the Textify portal; there is no API for this. Then send with the template id. The header image is ready: `public/inv/crdb/whatsapp-header.jpg`.

### Email
- **Microsoft 365 connector** (sends as the Trinity info mailbox): it allows only basic HTML, with **no style and no images**, so it can't send the designed email.
- **Gmail connector:** inline images work (`cid:`), but **do not use the owner's Gmail** (see the rules at the top).
- **Designed emails go out as Outlook `.eml` files.** The owner sends them by hand (section 6).

## 5. Pass design (what the guest sees and saves)

- **On screen:** `src/inv/guest/Passes.jsx` + `guest.css`.
- **Saved PNG/PDF:** canvas `src/inv/guest/passArt.js`. Shared geometry: `passArt.geo.js`.
- **Assets** in `public/inv/crdb/`:
  - `arch.webp`: the wooden entry arch with the QR inside it
  - `forest.webp`
  - `wood.webp`
  - `sign.webp`: the swinging CRDB NI MIMI sign
- **Layout, top to bottom:**
  - Hero: elephant, swinging sign, event-name plank.
  - Cream card: the guest's job title (falls back to "Guest · Mgeni"), name, then the date and venue cards.
  - Forest panel: the arch with the QR, then the pass number pill.
  - Wood tagline plank.
  - "Event experience by Trinity" credit.
  - Outside the card: "Technology partner · Bermi Techs".
- **Sign swing:** `.inv-swing` in `src/inv/theme.css`, **3.4 s, ±1.8°** (made a little faster in #37).
- Portal downloads are **PDF**, not Excel. Flags were removed everywhere.

## 6. Invitation emails (Outlook `.eml` pack)

**Built 7 Dec and handed to the owner as `CRDB-BMC-2026-Invitation-Emails-Outlook.zip`** (188 MB, 556 emails, real-event links).

| Folder | Emails |
|---|---|
| 00-TEST-FIRST | test to the owner + Godfrey (GM, real link) |
| 01-Committee | 29 |
| 02-Directors | 20 |
| 03-HODs-and-Zonal-Managers | 78 |
| 04-Senior-Managers | 97 |
| 05-ZBMs-ZQAs-HRBPs | 23 |
| 06-Branch-Managers | 253 |
| 07-Subsidiaries | 46 |
| 08-Additional-Names | 10 |

The zip also holds `CRDB-BMC-2026-Email-Checklist.xlsx` (one sheet per folder, with a "Sent" column) and `READ-ME-FIRST.txt` (how to send).

**What is in each email:**
- To: the guest. Subject: *"{Name}, you are invited: CRDB Branch Managers Conference 2026 · 10–11 December, Mt Meru Hotel"*.
- `X-Unsent: 1`, so classic Outlook opens it ready to send.
- Body:
  - The swinging-sign GIF (480 px, 10 frames, 237 KB).
  - "Dear {name}" and, right under it, the **job title from the Excel** (tidied: "Branch Manager", "Manager, AI Governance & Model Risk"). 555 of 556 have one; Godfrey Joel Ng'urah has none in the Excel.
  - The details table and a green CONFIRM button with the personal link.
  - "Your pass will look like this" preview (480 px JPG).
- **Only the Committee emails** say "as a member of the organising committee".

**Rebuild:** `docs/crdb-bmc-2026/tools/mk_eml_pack.py` + `eml_body.html`.
1. Export the tokens from the DB as `{email: [token, full_name]}` into `zip2/tok.json`:
   ```sql
   select lower(email), token, full_name from inv.guests where event_id='crdb-bmc-2026' and email<>''
   ```
2. Use the Excel export `all/guests.json`. Typos are normalised in the script.

**Old files that are out of date:** the earlier committee eml zip and Godfrey's first `.eml` used **test-event** links. Do not send them.

**Word mail merge (alternative):** `docs/crdb-bmc-2026/email/2-…docx` + `3-How-to-send-from-Outlook.docx`.
- The body text says "member of the organising committee", so use it only for the committee, or edit the text first.

**Not covered by email:**
- Badru Iddi (Directors) and Nyabhele Makele (Senior Managers) have no email address.
- Patient Mweze and Mediateur Muhire appear twice in the Excel; their emails are in 07-Subsidiaries.

### Tools (`docs/crdb-bmc-2026/tools/`)

| File | Use |
|---|---|
| `mk_eml_pack.py`, `eml_body.html` | Builds the per-group `.eml` pack (above). |
| `mk_outlook.py <workdir>` | Builds the mail-merge xlsx and the email and how-to docx. |
| `mk_swing_gif.py` | Makes the swinging-sign GIF from `sign.webp` + `forest.webp`. |
| `pv.cjs` | Playwright: renders a sample saved pass from the e2e build. |

## 7. Workflow used (keep it)

- **Branch:** `claude/busy-wright-6ae988`. Before each new PR, reset it onto `origin/main`, commit, then push with `--force`.
- **PR:** `gh api repos/bermi1/trinity/pulls --input pr.json`. Wait for the **"Tests and build"** check, then squash-merge with `gh api -X PUT repos/bermi1/trinity/pulls/<n>/merge -f merge_method=squash`. Check `/version.json` after the Vercel deploy.
- **Tests:** `npx vitest run --dir src`.
- **Merged so far:**
  - #33: dates, venue, PDFs
  - #34: faster swing
  - #35: real arch, forest and wood design
  - #36: job title on the pass
  - #37: swing 3.4 s, plus the first handoff

## 8. To fix or do next (tomorrow, 8 Dec)

1. **Send the emails from Outlook:**
   - Run the test first, then folder by folder in batches of about 50–100 per hour.
   - Tick the checklist as you go.
   - Then record the batches in the control room (Email tab).
2. **Delete the duplicate "Patient Mweze"** (the row with no email) in `crdb-bmc-2026`. It needs the owner's approval click:
   ```sql
   delete from inv.tickets where guest_id in (select id from inv.guests where event_id='crdb-bmc-2026' and full_name='Patient Mweze' and coalesce(email,'')='');
   delete from inv.guests where event_id='crdb-bmc-2026' and full_name='Patient Mweze' and coalesce(email,'')='';
   ```
3. **Voice broadcast to everyone:**
   - Top up Textify first (about 51,000 TSh needed, about 9,700 available).
   - Use the script in section 4, with "good morning" if it goes before noon.
   - Ideally call only guests who have **not yet confirmed** (`rsvp is null`), which is cheaper.
4. **Missing or wrong phone numbers** (the owner to supply):
   - Gerald (committee): landline only.
   - Deronia, Kimwemwe, Jean-luc: invalid numbers.
   - The 16 guests with no phone.
   - The 28 foreign numbers need an international SMS route.
5. **"Dr" titles:** if the owner gives names, add "Dr" to `full_name` before any resend.
6. **Godfrey (GM):** he only heard 11 seconds of the first test call. Re-call him if wanted.
7. **WhatsApp:** template approval in Textify, then send the template id.
8. Watch the confirmations in the portal: `/crdb-bmc-2026` (dashboard) and the control room.
9. The promo videos still show the old dates and flags. Re-record them only if asked.
