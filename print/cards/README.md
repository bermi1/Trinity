# NFC business cards

Each card does two things:

| On the card | What happens | Internet |
| --- | --- | --- |
| **QR code** (back, with the logo) | The phone camera offers "Add contact": name, title, company, mobile, email, office address and the website www.trinitymark.co.tz. The same QR is in `thadeo-qr.svg` / `.png` for sharing. | **Not needed** |
| **NFC chip** (inside) | Tapping the phone on the card goes straight to "Add contact" (like the QR), with the digital card page behind it: (Trinity logo as the contact picture), Call, WhatsApp, Email, Map, and a short brief about Trinity Mark Solutions. | Needed for the first visit |

Digital card page: `https://trinityssite.vercel.app/card/thadeo`. The NFC design is `thadeo-nfc-print.pdf` (QR front, logo back).

## Before printing (important)

The web address goes into the QR code and the NFC chip, and **can't be changed after printing**. If the cards should
use the company domain (for example `https://card.trinitymark.co.tz/thadeo` or `https://trinitymark.co.tz/card/thadeo`),
set that domain up first, change `BASE` in `src/card/people.js`, and run the print script again.

## Print specification

- File: `thadeo-card-print.pdf`. Page 1 is the front, page 2 is the back.
- Finished size: 85.6 × 54 mm (standard CR80 NFC PVC card). The file is 89.6 × 58 mm: 2 mm bleed on every side, no crop marks.
- Colours: navy #1A345F, deep navy #142847 (pattern), gold #AC9358. Ask the printer for a proof of the gold. Metallic gold foil also works for the logo mark and the gold text.
- Keep the QR code exactly as it is: on its white tile, not foiled, embossed or printed smaller than 22 mm.
- Previews at the finished size: `thadeo-front.png`, `thadeo-back.png`.

## NFC chip

- Chip: NTAG215 or NTAG216. NTAG213 (144 bytes) is also enough for a web link.
- Write **one URI record**: `https://trinityssite.vercel.app/card/thadeo?save` (the `?save` makes the tap go straight to
  "Add contact", like the QR; the card page stays behind it). Use the address as it is after any domain change.
  Free apps: "NFC Tools" (Android and iPhone).
- Then **lock** the chip (NFC Tools → Other → Lock tag) so nobody can rewrite it.
- iPhone XS and newer and most Android phones read it with the screen unlocked, without an app.
  A link is used rather than a contact stored on the chip because iPhones only open links from a card by themselves.

## A card for another person

Add them to `PEOPLE` in `src/card/people.js`, deploy, then run:

```bash
PW_CHROMIUM=/opt/pw-browsers/chromium node scripts/card-print.mjs <slug>
```

The print PDF and previews are created here, plus the contact picture (`public/card/photo.jpg`). The design is the original
(MD_B.CARD.pdf): its background is kept as it is in `public/card/front-bg.svg` and `back-bg.svg`.

The stand-alone QR: `node scripts/card-qr.mjs <slug>` (the same code as on the card). Their page is `/card/<slug>`.
