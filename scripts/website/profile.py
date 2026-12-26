#!/usr/bin/env python3
"""Writes build/profile.html (A4, print layout) from the same content as the site."""
import os, sys, html
sys.path.insert(0, os.path.dirname(__file__))
from data import *
e = html.escape
A = '../../public/website/assets/'
work = ''.join(f'<div class="w"><img src="pdfimg/{w["imgs"][0][:-5]}-w.jpg"><b>{e(w["t"])}</b><span>{e(w["client"])} · {w["y"]}</span><p>{e(w["brief"])}</p></div>' for w in WORK[:6])
svc = ''.join(f'<div class="s"><img src="pdfimg/{s["img"][:-5]}-s.jpg"><b>{e(s["t"])}</b><p>{e(s["p"])}</p></div>' for s in SERVICES)
logos = ''.join(f'<span><img src="pdfimg/c-{f}.jpg"></span>' for t, f in CLIENT_LOGOS)
steps = ''.join(f'<li><b>{e(a)}</b> {e(b)}</li>' for a, b in STEPS)
doc = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Trinity Mark Solutions, company profile</title><style>
@font-face{{font-family:M;font-weight:400;src:url({A}fonts/montserrat-latin-400-normal.woff2)}}
@font-face{{font-family:M;font-weight:500;src:url({A}fonts/montserrat-latin-500-normal.woff2)}}
@font-face{{font-family:M;font-weight:600;src:url({A}fonts/montserrat-latin-600-normal.woff2)}}
@page{{size:A4;margin:0}}*{{box-sizing:border-box}}body{{margin:0;font:400 10.5pt/1.55 M,sans-serif;color:#1B2436}}
.pg{{width:210mm;height:297mm;padding:18mm;position:relative;overflow:hidden;page-break-after:always}}
.dark{{background:#0B1426;color:#F2F0EA}}.dark p{{color:rgba(242,240,234,.75)}}
.lbl{{font-size:8pt;font-weight:600;letter-spacing:.24em;text-transform:uppercase;color:#AC9358;margin:0 0 6mm}}
h1{{font-weight:500;font-size:30pt;line-height:1.1;margin:0 0 6mm;letter-spacing:-.02em}}h2{{font-weight:500;font-size:20pt;margin:0 0 8mm;letter-spacing:-.02em}}
.cover{{display:flex;flex-direction:column;justify-content:flex-end}}.cover>img.bg{{position:absolute;inset:0;width:100%;height:100%}}.cover::before{{content:"";position:absolute;inset:0;background:rgba(11,20,38,.58);z-index:0}}
.cover .in{{position:relative}}.cover .logo{{position:absolute;top:18mm;left:18mm;height:11mm}}
.grid2{{display:grid;grid-template-columns:1fr 1fr;gap:7mm}}.s img,.w img{{width:100%;height:32mm;margin-bottom:3mm}}
.s b,.w b{{display:block;font-weight:600;font-size:11pt}}.w span{{display:block;font-size:8.5pt;color:#AC9358;margin:1mm 0}}.s p,.w p{{margin:1mm 0 0;font-size:9pt;color:#4A5468}}
.w img{{height:38mm}}.svcpg .s img{{height:62mm}}.svcpg{{gap:10mm 8mm}}.logos{{display:grid;grid-template-columns:repeat(6,1fr);gap:3mm}}.logos span{{border:1px solid #E3E1DA;border-radius:2mm;height:22mm;display:grid;place-items:center;padding:2mm}}
.logos img{{max-width:100%;max-height:100%;object-fit:contain}}ol{{padding-left:5mm}}li{{margin-bottom:2mm}}
.contact div{{margin-bottom:5mm}}.contact b{{display:block;font-size:8pt;letter-spacing:.18em;text-transform:uppercase;color:#AC9358;margin-bottom:1mm}}
.foot{{position:absolute;left:18mm;right:18mm;bottom:12mm;font-size:8pt;color:#8A93A5;display:flex;justify-content:space-between}}
</style></head><body>
<section class="pg dark cover"><img class="bg" src="pdfimg/cover.jpg"><img class="logo" src="{A}brand/logo-white.png">
<div class="in"><p class="lbl">Company profile · 2026</p><h1>{e(BRAND_LINE)}</h1><p style="font-size:12pt;max-width:130mm">{e(SUMMARY)}</p></div></section>
<section class="pg"><p class="lbl">Who we are</p><h2>From the first idea to the last guest out.</h2>
<p>Trinity Mark Solutions is an events and brand experience company based in Dar es Salaam. We turn strategic ideas into live moments that people remember, for banks, brands, government institutions and civil society.</p>
<p>We plan, design, print, build and run events with our own ambassadors, ushers and production crews, so one team answers for the whole day. We also advise on communication and go-to-market, and our supply arm sources branded goods and materials through trusted partners.</p>
<p class="lbl" style="margin-top:10mm">How we work</p><ol>{steps}</ol>
<div class="foot"><span>Trinity Mark Solutions</span><span>{e(MOTTO)}</span></div></section>
<section class="pg"><p class="lbl">What we do</p><h2>Four services, one crew.</h2><div class="grid2 svcpg">{svc}</div>
<div class="foot"><span>Trinity Mark Solutions</span><span>trinitymark.co.tz</span></div></section>
<section class="pg"><p class="lbl">Selected work</p><h2>Recent projects</h2><div class="grid2">{work}</div>
<div class="foot"><span>Trinity Mark Solutions</span><span>trinitymark.co.tz</span></div></section>
<section class="pg dark"><p class="lbl">Trusted by</p><h2>Brands and institutions we work for</h2>
<div class="logos" style="background:#fff;padding:4mm;border-radius:3mm">{logos}</div>
<p class="lbl" style="margin-top:14mm">Talk to us</p><div class="contact">
<div><b>Call or WhatsApp</b>{PHONE} · {PHONE_2}</div><div><b>Email</b>{EMAIL}</div><div><b>Office</b>{e(ADDRESS)}</div><div><b>Instagram</b>@trinity_mark__solutions_</div></div>
<div class="foot"><span>© 2026 Trinity Mark Solutions</span><span>{e(MOTTO)}</span></div></section>
</body></html>'''
open(os.path.join(os.path.dirname(__file__), 'profile.html'), 'w').write(doc)
