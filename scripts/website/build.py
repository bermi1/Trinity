#!/usr/bin/env python3
"""Builds the Trinity Mark Solutions public site (cinematic dark) as static, crawlable HTML.
Every page lives in its own folder (clean URLs) and links with relative paths, so the site
works under /website/ on the Trinity deployment, at a domain root, or opened from disk."""
import os, html, sys
sys.path.insert(0, os.path.dirname(__file__))
from data import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'website')
BASE_PATH = '/website/'  # where the site is served on the Trinity deployment
e = html.escape

MARK = ('<svg class="mark" viewBox="130 110 192 212" fill="none" stroke="currentColor" stroke-width="20" '
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M153 130 V186 Q153 214 182 214 '
        'H274 Q304 214 284 240 L214 298 Q205 306 196 298 L168 248"/><path d="M201 158 H266"/></svg>')
ARROW = ('<svg class="ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
         'stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')
WA_ICON = ('<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 '
           '7L3 29l6.4-2c2 1.1 4.3 1.6 6.6 1.6 7.2 0 13-5.7 13-12.8C29 8.7 23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3'
           '-3.8 1.2 1.2-3.7-.3-.4A10.5 10.5 0 0 1 5.3 15.8C5.3 10 10.1 5.3 16 5.3s10.7 4.7 10.7 10.5S21.9 26.4 16 26.4zm5.9-'
           '7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.6l-1-'
           '2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.1-1.2 2.8 1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.8 5 2.2.9 3 1 4.1.8.7-.1'
           ' 1.9-.8 2.2-1.5s.3-1.3.2-1.5c-.1-.1-.3-.2-.6-.3z"/></svg>')
IG_ICON = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" '
           'stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" '
           'cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg>')

NAV = [('', 'Home'), ('work/', 'Work'), ('services/', 'Services'), ('clients/', 'Clients'), ('about/', 'About'), ('contact/', 'Contact')]
WA_LINK = f'https://wa.me/{WA}?text=' + 'Hello%20Trinity%20Mark%2C%20I%27d%20like%20to%20talk%20about%20an%20event.'


import re
IMG_RE=re.compile(r'<img src="(\{R\}|\.\./)*\{?R?\}?assets/([a-z0-9-]+)\.webp"')

BASE = os.environ.get('WEBSITE_BASE', '/website/')


INTRO = ('<div class="intro" id="intro" aria-hidden="true"><div class="ipat"></div><div class="icore">'
         + MARK.replace('class="mark"', 'class="imark"')
         + '<p class="iword"><span>TRINITY</span><small>MARK SOLUTIONS</small></p></div><i class="ibar"></i></div>')


def page(path, title, desc, body, og='assets/wellness-group.webp', active='', noindex=False):
    depth = path.count('/')  # 'work/caf/' -> 2
    r = BASE  # absolute paths, so pages work with or without a trailing slash
    canon = SITE + '/' + path
    navl = ''.join(f'<a href="{r}{h}"{" aria-current=\"page\"" if h == active else ""}>{t}</a>' for h, t in NAV)
    doc = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
{'<meta name="robots" content="noindex">' if noindex else ''}
<link rel="canonical" href="{canon}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Trinity Mark Solutions">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{SITE}/{og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B1426">
<link rel="icon" href="{r}assets/brand/mark.svg" type="image/svg+xml">
<link rel="preload" href="{r}assets/fonts/montserrat-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>

<script>document.documentElement.classList.add('js');try{{if(sessionStorage.getItem('tms-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('nointro')}}catch(e){{}}</script>
<style>
:root{{--bg:#0B1426;--ink:#F2F0EA}}
@media (prefers-color-scheme:dark){{:root:not([data-theme="light"]){{--bg:#0B1426;--ink:#F2F0EA}}}}
:root[data-theme="dark"]{{--bg:#0B1426;--ink:#F2F0EA}}
body{{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.65 Montserrat,"Segoe UI",system-ui,sans-serif}}
</style>
<link rel="stylesheet" href="{r}site.css">
{f'<link rel="stylesheet" href="{r}logo3d.css">' if 'data-logo3d' in body else ''}
</head>
<body>
{INTRO if path == '' else ''}<a class="skip" href="#main">Skip to content</a>
<header class="nav" id="nav">
<div class="wrap">
<a class="brand" href="{r}" aria-label="Trinity Mark Solutions, home"><img src="{r}assets/brand/logo-white-354.webp" alt="Trinity Mark Solutions" width="177" height="34"></a>
<nav class="links" id="links" aria-label="Main">{navl}<a class="cta" href="{r}contact/">Start a project</a></nav>
<button class="menu" id="menu" aria-controls="links" aria-expanded="false" aria-label="Open menu"><span></span><span></span></button>
</div>
</header>
<main id="main">
{body.replace('{R}', r)}
</main>
<footer class="foot">
<div class="wrap fgrid">
<div class="fbrand">{MARK}<p class="fline">{e(HERO_H1)}</p><p class="fsub">{e(MOTTO)}</p></div>
<div><h2>Pages</h2><ul>{''.join(f'<li><a href="{r}{h}">{t}</a></li>' for h, t in NAV[1:])}<li><a href="{r}assets/trinity-mark-profile.pdf" download>Company profile (PDF)</a></li></ul></div>
<div><h2>Services</h2><ul>{''.join(f'<li><a href="{r}services/#{s["id"]}">{e(s["t"])}</a></li>' for s in SERVICES)}</ul></div>
<div><h2>Talk to us</h2><ul>
<li>{e(ADDRESS)}</li>
<li><a href="tel:{PHONE.replace(' ', '')}">{PHONE}</a></li>
<li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
</ul><a class="ig" href="{INSTAGRAM}" aria-label="Trinity Mark on Instagram" rel="noopener">{IG_ICON}</a></div>
</div>
<div class="wrap fbottom"><span>© 2026 Trinity Mark Solutions</span><span>Dar es Salaam, Tanzania</span></div>
</footer>
<a class="wa" href="{WA_LINK}" aria-label="WhatsApp us: chat with Trinity Mark" rel="noopener">{WA_ICON}<span>WhatsApp us</span></a>
{f'<script src="{r}logo3d.js" defer></script>' if 'data-logo3d' in body else ''}
<script src="{r}site.js" defer></script>
</body>
</html>
'''
    def srcset(m):
        name = m.group(2); full = m.group(0)
        if not os.path.exists(os.path.join(OUT, 'assets', name + '-640.webp')): return full
        pre = full[len('<img src="'):full.index('assets/')]
        return (full + f' srcset="{pre}assets/{name}-640.webp 640w, {pre}assets/{name}.webp 1400w" '
                'sizes="(max-width: 700px) 92vw, (max-width: 1100px) 50vw, 800px"')
    doc = re.sub(r'<img src="((?:\.\./|/website/)*)assets/([a-z0-9-]+)\.webp"', srcset, doc)
    dest = os.path.join(OUT, path, 'index.html')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, 'w').write(doc)
    return path


def head(label, h2, link=None, linktext=None):
    a = f'<a class="more" href="{{R}}{link}">{linktext}{ARROW}</a>' if link else ''
    return f'<div class="head rv"><div><p class="label">{label}</p><h2>{h2}</h2></div>{a}</div>'


def card(w, cls='frame'):
    return (f'<a class="{cls} rv" href="{{R}}work/{w["slug"]}/"><figure><img src="{{R}}assets/{w.get("cover", w["imgs"][0])}" '
            f'alt="{e(w["t"])}" loading="lazy"></figure><div class="cap"><span class="meta">{e(w["kind"])} · {w["y"]}</span>'
            f'<b>{e(w["t"])}</b><span class="cl">{e(w["client"])}</span></div></a>')


def logos(n=None):
    items = CLIENT_LOGOS[:n] if n else CLIENT_LOGOS
    return '<div class="logos rv">' + ''.join(
        f'<span><img src="{{R}}assets/clients/{f}.webp" alt="{e(t)}" loading="lazy" width="180" height="120"></span>' for t, f in items) + '</div>'


def cta(title='Have a date in the diary?', text='Send us the brief. We’ll come back with a concept and a budget.'):
    return (f'<section class="cta"><div class="wrap"><h2 class="rv">{title}</h2><div class="rv"><p>{text}</p>'
            f'<div class="btns"><a class="btn gold" href="{{R}}contact/">Start a project</a>'
            f'<a class="btn ghost" href="{WA_LINK}" rel="noopener">WhatsApp us</a></div></div></div></section>')


def proof():
    return '<section class="proof" aria-label="Trinity in figures"><div class="wrap">' + ''.join(
        f'<div class="rv"><b>{n}</b><span>{e(t)}</span></div>' for n, t in PROOF) + '</div></section>'
    # TODO(Trinity): add years in business, events delivered and guests served once confirmed.


def reels(n):
    def one(c, t, img):
        bg = f'<span class="film-mark"><b>{e(t)}</b><small>Watch on film</small></span>'
        return (f'<figure class="film rv"><button class="film-play" type="button" data-reel="{c}" aria-label="Play the {e(t)} video">'
                f'{bg}<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button>'
                f'<figcaption>{e(t)}</figcaption></figure>')
    return '<div class="films">' + ''.join(one(*r) for r in REELS[:n]) + '</div>'


def build():
    pages = []
    # ---------- Home ----------
    strip = ''.join(card(w) for w in WORK[:8])
    svc = ''.join(f'<a class="svc rv" href="{{R}}services/#{s["id"]}"><figure><img src="{{R}}assets/{s["img"]}" alt="" loading="lazy"></figure>'
                  f'<div><h3>{e(s["t"])}</h3><p>{e(s["p"])}</p></div></a>' for s in SERVICES)
    home = f'''<section class="hero">
<img class="hero-img" src="{{R}}assets/kilimo-hall.webp" srcset="{{R}}assets/kilimo-hall-640.webp 640w, {{R}}assets/kilimo-hall.webp 1325w" sizes="100vw" alt="" aria-hidden="true" fetchpriority="high">
<div class="shade" aria-hidden="true"></div>
<div class="wrap hcopy">
<p class="label">Events · Exhibitions · Branding</p>
<h1>{e(BRAND_LINE)}</h1>
<div class="btns"><a class="btn gold" href="{{R}}work/">See our work{ARROW}</a><a class="btn ghost" href="{WA_LINK}" rel="noopener">WhatsApp us</a></div>
</div>
<div class="hpat" aria-hidden="true"></div>
</section>
<section class="glance" aria-label="What Trinity does"><div class="wrap">{''.join(f'<a href="{{R}}services/#{s_["id"]}"><img src="{{R}}assets/{s_["chip"]}" alt="" loading="lazy"><span><b>{e(s_["t"])}</b><small>{e(s_["short"])}</small></span></a>' for s_ in SERVICES)}</div></section>
<section class="sec" id="work">
<div class="wrap">{head('Selected work', 'Recent projects', 'work/', 'All work')}
<div class="slider" data-slider><div class="track" tabindex="0" aria-label="Recent projects, swipe to see more">{''.join(card(w, 'tile slide') for w in [x for x in WORK if not x.get('soft')][:10])}</div>
<div class="sctl"><div class="sbar"><i></i></div><button class="sarr prev" type="button" aria-label="Previous projects">{ARROW}</button><button class="sarr next" type="button" aria-label="Next projects">{ARROW}</button></div></div></div>
</section>
<section class="sec light pat" id="why">
<div class="wrap">{head('Why Trinity', 'One partner from the brief to the breakdown', 'about/', 'About us')}
<div class="why swipe">{''.join(f'<div class="rv"><b>{e(a)}</b><p>{e(b)}</p></div>' for a, b in WHY)}</div></div>
</section>
<section class="sec light" id="clients">
<div class="wrap">{head('Clients', 'Brands and institutions we work for', 'clients/', 'All clients')}
{logos(10)}</div>
</section>
{cta()}'''
    pages.append(page('', 'Trinity Mark Solutions | Events, exhibitions and branding in Tanzania',
                      'Trinity Mark Solutions designs, builds and runs events, exhibitions, branding and activations for Tanzania’s banks, brands and institutions.',
                      home.replace('<link rel="stylesheet" href="{R}site.css">', ''), active='')
                 )
    # ---------- Work index ----------
    grid = ''.join(card(w, 'tile') for w in WORK)
    body = f'''<section class="phero"><div class="wrap"><p class="label">Our work</p><h1>Projects we have built.</h1>
<p class="lead">Stadiums, launches, ceremonies and staff days across Tanzania. Open any project to see the brief and what we built.</p></div></section>
<section class="sec tight"><div class="wrap"><div class="tiles">{grid}</div></div></section>
<section class="sec alt" id="film"><div class="wrap">{head('On film', 'Our events in motion')}{reels(8)}</div></section>{cta()}'''
    pages.append(page('work/', 'Our work | Trinity Mark Solutions',
                      'Case studies from Trinity Mark Solutions: stadium branding, launches, national ceremonies, staff activations and venue set-ups in Tanzania.',
                      body, active='work/'))
    # ---------- Case studies ----------
    for i, w in enumerate(WORK):
        nxt = WORK[(i + 1) % len(WORK)]
        gal = ''.join(f'<figure class="rv"><img src="{{R}}assets/{im}" alt="{e(w["t"])}, photo {k+1}" loading="{"eager" if k == 0 else "lazy"}"></figure>'
                      for k, im in enumerate(w['imgs']))
        facts = ''.join(f'<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>' for a, b in w['facts'])
        built = ''.join(f'<li>{e(b)}</li>' for b in w['built'])
        body = f'''<section class="case-hero{' plain' if w.get('soft') else ''}">{'' if w.get('soft') else f'<img class="bg" src="{{R}}assets/{w["imgs"][0]}" alt="" aria-hidden="true" fetchpriority="high">'}<div class="shade"></div>
<div class="wrap"><a class="back" href="{{R}}work/">All work</a><p class="label">{e(w["kind"])} · {w["y"]}</p><h1>{e(w["t"])}</h1>
<p class="lead">{e(w["client"])} · {e(w["where"])}</p></div></section>
<section class="sec tight"><div class="wrap case">
<div class="rv"><h2>The brief</h2><p>{e(w["brief"])}</p><h2>What we built</h2><ul class="ticks">{built}</ul></div>
<aside class="rv"><h2>At a glance</h2><dl class="facts">{facts}</dl>
<!-- TODO(Trinity): results in numbers (guests, days to build, reach) and a client quote. -->
<a class="btn gold" href="{{R}}contact/">Plan something similar</a></aside>
</div>
<div class="wrap gallery g{len(w["imgs"])}">{gal}</div>
<div class="wrap nextp"><a href="{{R}}work/{nxt["slug"]}/"><span class="label">Next project</span><b>{e(nxt["t"])}</b>{ARROW}</a></div>
</section>{cta()}'''
        pages.append(page(f'work/{w["slug"]}/', f'{w["t"]} | Trinity Mark Solutions',
                          f'{w["t"]} ({w["y"]}) for {w["client"]}: {w["brief"]}', body, og=f'assets/{w["imgs"][0]}', active='work/'))
    # ---------- Services ----------
    rows = ''.join(f'''<article class="srow rv" id="{s["id"]}"><figure><img src="{{R}}assets/{s["img"]}" alt="{e(s["t"])} by Trinity Mark" loading="lazy"></figure>
<div><p class="label">0{k+1}</p><h2>{e(s["t"])}</h2><p>{e(s["p"])}</p><a class="more" href="{{R}}contact/">Ask about {e(s["t"].lower())}{ARROW}</a></div></article>'''
                   for k, s in enumerate(SERVICES))
    steps = ''.join(f'<li class="rv"><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in STEPS)
    body = f'''<section class="phero"><div class="wrap"><p class="label">Services</p><h1>Everything your event needs, under one roof.</h1>
<p class="lead">We design, print, build and run it ourselves, so one team answers for the whole event.</p></div></section>
<section class="sec tight"><div class="wrap srows">{rows}</div></section>
<section class="sec alt"><div class="wrap">{head('How we work', 'Four steps from brief to show day')}<ol class="steps">{steps}</ol></div></section>{cta()}'''
    pages.append(page('services/', 'Services | Trinity Mark Solutions',
                      'Events and conferences, exhibitions and stands, branding and printing, and brand activations, delivered by Trinity Mark Solutions in Tanzania.',
                      body, og='assets/kilimo-hall.webp', active='services/'))
    # ---------- Clients ----------
    body = f'''<section class="phero"><div class="wrap"><p class="label">Clients</p><h1>Brands and institutions we work for.</h1>
<p class="lead">Banks, telecoms, global drinks brands, government, the church and development partners.</p></div></section>
<section class="sec tight"><div class="wrap">{logos()}</div></section>{cta()}'''
    pages.append(page('clients/', 'Clients | Trinity Mark Solutions',
                      'Clients of Trinity Mark Solutions include CRDB Bank, Huawei, Tecno, Halotel, Absa, NBC, UNDP, KKKT, Puma Energy and Yara.',
                      body, active='clients/'))
    # ---------- About ----------
    leaders = ''.join(f'<div class="leader rv"><figure><img src="{{R}}assets/{l["img"]}" alt="{e(l["n"])}, {e(l["r"])}, Trinity Mark Solutions" loading="lazy"></figure><h3>{e(l["n"])}</h3><p>{e(l["r"])}</p></div>' for l in LEADERS)
    team = ''.join(f'<div class="person rv"><figure><img src="{{R}}assets/{t["img"]}" alt="{e(t["t"])} at a Trinity event" loading="lazy"></figure><h3>{e(t["t"])}</h3><p>{e(t["p"])}</p></div>' for t in TEAM)
    body = f'''<section class="phero"><div class="wrap"><p class="label">About Trinity</p><h1>One team, from the first idea to the last guest out.</h1>
<p class="lead">{e(MOTTO)}</p></div></section>
<section class="sec tight"><div class="wrap split">
<div class="rv"><h2>Who we are</h2>
<p>Trinity Mark Solutions is an events and brand experience company in Dar es Salaam. We turn a brief into a live moment people remember, for banks, brands, government and civil society.</p>
<p>One team handles the whole job: strategy and concept, design, printing and fabrication, the build, and the crews who run the day. Behind the events, we also advise on communication and go-to-market, and supply branded goods through trusted partners.</p></div>
<figure class="rv"><img src="{{R}}assets/kinondoni-1.webp" alt="A launch evening set up by Trinity Mark" loading="lazy"></figure>
</div></section>
<section class="sec alt lead-sec"><div class="wrap">{head('Our leadership', 'The people behind every Trinity event')}<div class="leaders">{leaders}</div></div></section>
<section class="sec"><div class="wrap">{head('How we work', 'Four steps from brief to show day')}<ol class="steps">{''.join(f'<li class="rv"><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in STEPS)}</ol></div></section>
{cta()}'''
    pages.append(page('about/', 'About | Trinity Mark Solutions',
                      'Trinity Mark Solutions is a Dar es Salaam events and brand experience company with its own ambassadors, ushers and production crews.',
                      body, og='assets/kinondoni-1.webp', active='about/'))
    # ---------- Contact ----------
    body = f'''<section class="phero"><div class="wrap"><p class="label">Contact</p><h1>Tell us about your event.</h1>
<p class="lead">We usually reply within a working day. For anything urgent, WhatsApp is fastest.</p></div></section>
<section class="sec tight"><div class="wrap contact">
<form class="form rv" id="brief" data-wa="{WA}" data-email="{EMAIL}">
<div class="two"><label>Your name<input name="name" autocomplete="name" required></label>
<label>Organisation<input name="org" autocomplete="organization"></label></div>
<div class="two"><label>Phone or email<input name="reach" required></label>
<label>Event date<input name="date" placeholder="e.g. 14 March 2027"></label></div>
<label>What do you need?<select name="need"><option>Event or conference</option><option>Exhibition stand</option><option>Branding and printing</option><option>Brand activation</option><option>Something else</option></select></label>
<label>Tell us more<textarea name="msg" rows="5" placeholder="Guests, venue, budget, anything you already know"></textarea></label>
<div class="btns"><button class="btn gold" type="submit" name="via" value="wa">Send on WhatsApp</button><button class="btn ghost" type="submit" name="via" value="email">Send by email</button></div>
<p class="note">Both buttons open your own WhatsApp or email app with the message filled in, so nothing is sent until you press send there.</p>
</form>
<aside class="rv"><dl class="facts big">
<div><dt>Call or WhatsApp</dt><dd><a href="tel:{PHONE.replace(' ', '')}">{PHONE}</a><br><a href="tel:{PHONE_2.replace(' ', '')}">{PHONE_2}</a></dd></div>
<div><dt>Email</dt><dd><a href="mailto:{EMAIL}">{EMAIL}</a></dd></div>
<div><dt>Office</dt><dd>{e(ADDRESS)}</dd></div></dl>
<a class="more" href="https://www.google.com/maps/search/?api=1&amp;query=26+Hekima+Street+Dar+es+Salaam" rel="noopener">Open in Google Maps{ARROW}</a></aside>
</div></section>'''
    pages.append(page('contact/', 'Contact | Trinity Mark Solutions',
                      'Contact Trinity Mark Solutions in Dar es Salaam: call or WhatsApp +255 769 842 911, email info@trinitymark.co.tz, or send your event brief.',
                      body, active='contact/'))
    # ---------- sitemap / robots ----------
    urls = ''.join(f'<url><loc>{SITE}/{p}</loc><changefreq>monthly</changefreq></url>' for p in pages)
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    open(os.path.join(OUT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    print('pages', len(pages))


if __name__ == '__main__':
    build()
