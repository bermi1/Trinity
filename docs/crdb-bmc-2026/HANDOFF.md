# CRDB Branch Managers Conference 2026: handoff

This is the working state of the **CRDB NI MIMI** invitation system, as of 7 Dec 2026. Any account or session can pick up from here.

The system is built on top of the live **Trinity Mark 360** app. **Golden rule:** never change or break existing Trinity code. All invitation work lives in its own `inv` schema, its own `src/inv/` folder and its own HTML entry points.

> This file holds no secrets and no personal phone numbers or emails. Keys live in Supabase (`server_secrets`). Guest data lives in the database.

---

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
| `/bmc26/:token` (also `/i/:token`) | Guest invitation: confirm or decline, then passes appear at once | `invite.html` → `src/inv/guest/` |
| `/crdb-bmc-2026` (also `/crdb`) | CRDB client portal: dashboard, guest list, PDF downloads | `crdb.html` → `src/inv/portal/` |
| `/crdb-bmc-2026/control`, `/tms/events` | Trinity control room: import, SMS, broadcast, email, guests | `control.html` → `src/inv/control/` |
| `/crdb-bmc-2026/scan` | Door scanner (camera QR scan) | `control.html` → `Scanner.jsx` |

The routes are defined in `vercel.json` under `rewrites`.

## 3. Backend (Supabase project `mvjodqspewbjyroygsre`)

- **Schema `inv`** (tables: events, guests, tickets, scans, portal users and so on). The client never touches it directly. Everything goes through `public.inv_*` SECURITY DEFINER RPCs:
  `inv_open, inv_answer, inv_event_get, inv_event_save, inv_guests_add, inv_guests_list, inv_guests_update, inv_guest_remove, inv_tickets_list, inv_scan, inv_scans_list, inv_clear_scans, inv_stats, inv_email_batch_add, inv_portal_login, inv_portal_logout, inv_portal_set_user, inv_portal_guests, inv_portal_stats`
- **Migrations** (in order), under `supabase/migrations/`:
  - `20261206000000_invitations.sql`
  - `20261206100000_invitations_own_schema.sql`
  - `20261206200000_invitations_broadcast.sql`
  - `20261206300000_invitations_dates.sql`: dates 10–11 Dec, Mt Meru Hotel, SMS and voice text
- **Edge function** `inv-sms` sends the invitation SMS through Textify.
- **Tickets:** `inv.make_tickets` builds tickets from `guests.passes`. If you ever insert guests by SQL, set `passes = array['conference','cocktail']` and then run `make_tickets`. Otherwise the guest gets 0 passes. The control-room import already does this.

### Events in the database

| event_id | Purpose | State |
|---|---|---|
| `crdb-bmc-2026` | **Real event** | 0 guests yet; `rehearsal = true` |
| `crdb-bmc-2026-test` | Test event | 6 earlier testers plus the 29 organising-committee members (job titles from their Excel) |

## 4. Messaging (Textify, `https://portal.textify.africa/api/v1`)

Key: `server_secrets.TEXTIFY_API_KEY`. Sender: `TEXTIFY_SENDER` (TMS).

| Channel | Status | Notes |
|---|---|---|
| **SMS** | ✅ Working | `POST /messages`. Sent from SQL with `net.http_post`; read the reply in `net._http_response` by id. The committee got their invite SMS: 25 sent, 1 landline with no SMS, and the others are in the test group. Text: `CRDB Bank invites {name} to Branch Managers Conference 10-11 Dec, Mt Meru Hotel Arusha. Confirm: {link}` |
| **WhatsApp** | ⛔ Blocked | Even the shared "default" number only accepts **approved templates**. `GET /templates?channel=whatsapp` returned 0. You must create and approve a template in the Textify portal; there is no API for it. After that, send with the template id. The header image is ready: `public/inv/crdb/whatsapp-header.jpg`. |
| **Voice call** | ⛔ Blocked | Every call returns 403 `voice_key_disabled`. The owner must turn on Voice for the API key in the Textify portal (Voice → API access). Endpoint: `POST /voice/callouts/send` (`language` en, message ≤500 characters, `caller_name` required on the shared number, no calls 21:00–07:00). `/voice/otp` only speaks digits, so it is not useful here. The agreed script is **English only, no person's name**: *"Hello. This is CRDB Bank. You are invited to the CRDB Branch Managers Conference, on the tenth and eleventh of December, at Mount Meru Hotel, Arusha. Please open the text message we sent you and confirm your attendance. Your entry passes will appear at once. Thank you. CRDB ni mimi!"* |
| **Email (Outlook)** | ✅ Ready | Word mail merge from classic Outlook or Outlook for Mac. See section 6. |

## 5. Pass design (what the guest sees and saves)

- **On screen:** `src/inv/guest/Passes.jsx` + `guest.css`
- **Saved PNG/PDF:** canvas `src/inv/guest/passArt.js`
- **Shared geometry:** `src/inv/guest/passArt.geo.js` (`QR_BOX`, `ARCH_SCALE`)
- **Assets** in `public/inv/crdb/`:
  - `arch.webp`: the real wooden entry arch from the artwork, with the QR sitting inside it
  - `forest.webp`: the rainforest background
  - `wood.webp`: real wood texture for the planks
  - `sign.webp`: the swinging CRDB NI MIMI sign
- **Layout, top to bottom:**
  - Hero: elephant, swinging sign, and a wood plank with the event name.
  - Cream card: the guest's **job title from the Excel** above their name (falls back to "Guest · Mgeni"), then date and venue cards.
  - Forest panel: the arch with the QR, and the pass number pill.
  - Wood tagline plank.
  - Tiny "Event experience by Trinity" credit.
  - Outside the card: "Technology partner · Bermi Techs".
- The sign swing is `.inv-swing` in `src/inv/theme.css` (4.2 s, ±1.6°).
- Portal downloads are **PDF** (`listPdf` in `src/inv/portal/exports.js`), not Excel.
- Flags were removed everywhere.

## 6. Committee email pack (Outlook)

These files are in `docs/crdb-bmc-2026/email/`:

- `2-CRDB-BMC-2026-Invitation-Email.docx`: the mail-merge body.
  - The header is the **animated swinging sign** (`swing.gif`).
  - Then Dear «FullName», «JobTitle», the event details table and a green **CONFIRM MY ATTENDANCE** button (`HYPERLINK` to «InvitationLink»).
  - Then a fallback link, and a **"Your pass will look like this"** preview (`pass-preview.jpg`, with the QR blurred).
  - The footer reads "Technology by Bermi Techs".
- `3-How-to-send-from-Outlook.docx`: step-by-step instructions. Send a test to yourself first, using the "Test" sheet.
- **Recipients workbook:** not stored in git because it holds personal data. Regenerate it from the DB with `tools/mk_outlook.py`, which reads `rows.json`. Export `rows.json` from `inv.guests` for `crdb-bmc-2026-test`: first name, full name, job title, department, email, and the link `https://trinityssite.vercel.app/bmc26/<token>`.
- A Gmail test of this design was sent to the project owner and approved. The swing GIF and pass preview were added after that test.
- Note: older Outlook desktop versions show only the first GIF frame. That is fine, because frame 1 is the full sign.

### Tools (`docs/crdb-bmc-2026/tools/`)

| File | Use |
|---|---|
| `mk_outlook.py <workdir>` | Builds the recipients xlsx and the email and how-to docx. Needs `<workdir>/rows.json`, `<workdir>/gif/swing.gif` and `<workdir>/gif/pass-preview.jpg`. |
| `mk_swing_gif.py` | Makes the 600×280 swinging-sign GIF from `sign.webp` + `forest.webp`. |
| `pv.cjs` | Playwright script. Renders a sample saved pass from the e2e build (`npx vite build --mode e2e --outDir dist-e2e`, then preview on port 4174). |

## 7. Workflow used (keep it)

- **Branch:** `claude/busy-wright-6ae988`. Before each new PR, reset it onto `origin/main` (stash → `git checkout -B <branch> origin/main` → stash pop), commit, then push with `--force`.
- **PR:** `gh api repos/bermi1/trinity/pulls --input pr.json`. Wait for the **"Tests and build"** check, then merge with squash via `gh api -X PUT repos/bermi1/trinity/pulls/<n>/merge -f merge_method=squash`. Vercel deploys main; check `/version.json`.
- **Only merge after the owner says "go".**
- **Tests:** `npx vitest run --dir src` (287 passing).
- **Merged so far:**
  - #33: dates, venue, no flags, PDF downloads
  - #34: faster swing
  - #35: real arch, forest and wood design
  - #36: job title on the pass

## 8. Open items / waiting on the owner

1. **WhatsApp:** create and approve a template in Textify, then send its id.
2. **Voice:** enable Voice on the Textify API key, then test-call the owner with the English script above.
3. **Gerald (committee):** only a landline is on file. A mobile number is needed for SMS.
4. **Real guest list:** import the branch managers into `crdb-bmc-2026` through the control room (Import). This sets passes and tickets automatically.
5. **Before 10 Dec:** turn **rehearsal OFF** on `crdb-bmc-2026`.
6. After the Outlook mail merge goes out, record it in the control room (Email tab, which uses `inv_email_batch_add`).
7. The promo videos still show the old dates and flags. Re-record them only if asked.
8. Credits are tight, so keep changes small and cautious, and keep the existing Trinity system untouched.
