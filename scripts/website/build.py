#!/usr/bin/env python3
"""Builds the Trinity Mark Solutions public site (cinematic dark) as static, crawlable HTML.
Every page lives in its own folder (clean URLs) and links with relative paths, so the site
works under /website/ on the Trinity deployment, at a domain root, or opened from disk."""
from datetime import date
import os, html, sys, json
from PIL import Image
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
ASSETS = os.path.join(OUT, 'assets')
BY = {w['slug']: w for w in WORK}
UPLOADED = '2026-12-25'  # the day the event films went on the site
_dims = {}


def HD(film):
    """The full HD file of a project film, where the footage allows one."""
    return film + '-hd' if film in HD_FILMS else film


def dims(name):
    """Real pixel size of an asset, so the page never jumps while pictures load."""
    if name not in _dims:
        try:
            with Image.open(os.path.join(ASSETS, name)) as im: _dims[name] = im.size
        except (OSError, ValueError): _dims[name] = None
    return _dims[name]


def share(img, name):
    """1200x630 JPG for WhatsApp, Facebook and LinkedIn previews."""
    os.makedirs(os.path.join(ASSETS, 'og'), exist_ok=True)
    rel = f'assets/og/{name}.jpg'; dest = os.path.join(OUT, rel)
    if not os.path.exists(dest):
        with Image.open(os.path.join(ASSETS, img)) as im:
            im = im.convert('RGB'); k = max(1200 / im.width, 630 / im.height)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            x, y = (im.width - 1200) // 2, (im.height - 630) // 2
            im.crop((x, y, x + 1200, y + 630)).save(dest, quality=84, optimize=True, progressive=True)
    return rel


def short(t, n=155):
    return t if len(t) <= n else t[:n - 1].rsplit(' ', 1)[0].rstrip(' ,;:.') + '…'


def ld(path, crumbs, film):
    org = {'@type': 'ProfessionalService', '@id': SITE + '/#trinity', 'name': 'Trinity Mark Solutions', 'url': SITE + '/', 'description': SUMMARY,
           'telephone': [PHONE, PHONE_2], 'email': EMAIL, 'image': SITE + '/assets/og/home.jpg', 'logo': SITE + '/assets/brand/mark.svg', 'sameAs': [INSTAGRAM],
           'areaServed': 'Tanzania', 'address': {'@type': 'PostalAddress', 'streetAddress': '26 Hekima Street', 'addressLocality': 'Dar es Salaam', 'addressCountry': 'TZ'}}
    graph = [org]
    if crumbs:
        trail = [('', 'Home')] + crumbs
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': t, 'item': SITE + '/' + p} for i, (p, t) in enumerate(trail)]})
    if film:
        f, d = film['film']; m, sec = d.split(':')
        graph.append({'@type': 'VideoObject', 'name': film['t'], 'description': film['brief'], 'uploadDate': UPLOADED, 'duration': f'PT{int(m)}M{int(sec)}S',
                      'thumbnailUrl': f'{SITE}/assets/video/{f}.webp', 'contentUrl': f'{SITE[:-8]}{VIDEO}{HD(f)}.mp4'})
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/') + '</script>'


# what each gallery photo shows, from the last word of its file name
SEEN = dict(booth='the branded booth', stage='the stage', wall='the branded wall', tent='the branded tent', registration='the registration desk', guests='guests at the event',
            hall='the hall', crew='the crew at work', corridor='the branded corridor', arch='the entrance arch', entrance='the entrance', tables='the table settings', aisle='the decorated aisle',
            dance='dancers performing', workout='the group workout', safari='the safari set', court='the court', sign='the event sign', build='the set being built')


INTRO = ('<div class="intro" id="intro" aria-hidden="true"><div class="icore">' + MARK.replace('class="mark"', 'class="imark"')
         + '<p class="iword"><span>TRINITY</span><small>MARK SOLUTIONS</small></p></div></div>')


def page(path, title, desc, body, og='assets/og/home.jpg', active='', noindex=False, crumbs=None, film=None, dest=None):
    depth = path.count('/')  # 'work/caf/' -> 2
    r = BASE  # absolute paths, so pages work with or without a trailing slash
    canon = SITE + '/' + path
    over = (' class="over home"' if path == '' else ' class="over"') if 'data-over' in body else ''
    desc = short(desc)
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
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{SITE}/{og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="{r}assets/brand/mark.svg" type="image/svg+xml">
<link rel="preload" href="{r}assets/fonts/montserrat-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>

<script>document.documentElement.classList.add('js');try{{if(sessionStorage.getItem('tms-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('nointro')}}catch(e){{}}</script>
<style>
:root{{--bg:#fff;--ink:#22104A}}
@media (prefers-color-scheme:dark){{:root:not([data-theme="light"]){{--bg:#fff;--ink:#22104A}}}}
:root[data-theme="dark"]{{--bg:#fff;--ink:#22104A}}
body{{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.65 Montserrat,"Segoe UI",system-ui,sans-serif}}
</style>
<link rel="stylesheet" href="{r}site.css">
{'' if noindex else ld(path, crumbs, film)}
{f'<link rel="stylesheet" href="{r}logo3d.css">' if 'data-logo3d' in body else ''}
</head>
<body{over}>
{INTRO if path == '' else ''}<a class="skip" href="#main">Skip to content</a>
<header class="nav" id="nav">
<div class="wrap">
<a class="brand" href="{r}" aria-label="Trinity Mark Solutions, home"><img class="lw" src="{r}assets/brand/logo-white-354.webp" alt="" width="177" height="34"><img class="ln" src="{r}assets/brand/logo-navy-420.webp" alt="" width="178" height="34"></a>
<button class="menu" id="menu" aria-controls="links" aria-expanded="false" aria-label="Open menu"><span></span><span></span></button>
<nav class="links" id="links" aria-label="Main">{navl}<a class="cta" href="{r}contact/">Start a project</a></nav>
</div>
</header>
<main id="main">
{body.replace('{R}', r)}
</main>
<footer class="foot" data-dark>
<div class="wrap fgrid">
<a class="fbrand" href="{r}" aria-label="Trinity Mark Solutions, home"><img src="{r}assets/brand/logo-on-dark.svg" alt="" width="172" height="122" loading="lazy"></a>
<nav aria-label="Footer"><ul>{''.join(f'<li><a href="{r}{h}">{t}</a></li>' for h, t in NAV[1:])}</ul></nav>
<ul>{''.join(f'<li><a href="{r}services/{s["id"]}/">{e(s["t"])}</a></li>' for s in SERVICES)}</ul>
<ul><li><a href="tel:{PHONE.replace(' ', '')}">{PHONE}</a></li><li><a href="mailto:{EMAIL}">{EMAIL}</a></li><li>26 Hekima Street, Dar es Salaam</li></ul>
</div>
<div class="wrap fbottom"><span>© 2026 Trinity Mark Solutions</span><span class="flinks"><a href="{INSTAGRAM}" rel="noopener">Instagram</a><a href="{WA_LINK}" rel="noopener">WhatsApp</a><a href="{r}assets/trinity-mark-profile.pdf" download>Company profile</a><a href="/office" rel="nofollow">Staff sign in</a></span></div>
</footer>
<a class="wa" href="{WA_LINK}" aria-label="WhatsApp us: chat with Trinity Mark" rel="noopener">{WA_ICON}<span>WhatsApp us</span></a>
{f'<script src="{r}logo3d.js" defer></script>' if 'data-logo3d' in body else ''}
<script src="{r}site.js" defer></script>
</body>
</html>
'''
    def srcset(m):
        name = m.group(2); full = m.group(0)
        pre = full[len('<img src="'):full.index('assets/')]
        size = dims(name + '.webp')
        if not size or name.startswith('brand/'): return full
        steps = [(w, f'{name}-{t}.webp') for t, w in ((640, None), (1080, 1080)) if os.path.exists(os.path.join(OUT, 'assets', f'{name}-{t}.webp'))
                 for w in [w or dims(f'{name}-{t}.webp')[0]]]
        if not steps: return full
        steps = [x for x in steps if x[0] < size[0]] + [(size[0], name + '.webp')]
        return (full + ' srcset="' + ', '.join(f'{pre}assets/{n} {w}w' for w, n in steps) + '" '
                'sizes="(max-width: 700px) 94vw, (max-width: 1100px) 70vw, 1320px"')
    doc = re.sub(r'<img src="((?:\.\./|/website/)*)assets/([a-z0-9-]+)\.webp"', srcset, doc)
    def size(m):
        tag = m.group(0); src = re.search(r'assets/([^"?]+)"', tag)
        d = dims(src.group(1)) if src and ' width=' not in tag else None
        return tag[:-1] + f' width="{d[0]}" height="{d[1]}">' if d else tag
    doc = re.sub(r'<img src="[^>]*>', size, doc)
    dest = dest or os.path.join(OUT, path, 'index.html')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, 'w').write(doc)
    return path


PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'
PROFILE = f'<a class="btn line" href="{{R}}assets/trinity-mark-profile.pdf" download>Company profile (PDF)</a>'


def head(h2, link=None, linktext=None):
    a = f'<a class="more" href="{{R}}{link}">{linktext}{ARROW}</a>' if link else ''
    return f'<div class="head rv"><h2 class="up" aria-label="{h2}">{words(h2)}</h2>{a}</div>'


def clip(name, cls='clip', first=False, poster=True):
    """A silent looping clip. site.js loads it only when it is near; phones get the small version."""
    p = f'{{R}}assets/video/{name}-hd'; v = '?v=4' if name == 'hero' else ''  # raise when the hero film changes
    still = (f' poster="{p}-m.webp"' if first else '') + (f' data-poster="{p}.webp" data-poster-m="{p}-m.webp"' if poster else '')
    return (f'<video class="{cls}" muted loop playsinline preload="none"{still} '
            f'data-src="{VIDEO}{name}-hd.mp4{v}" data-src-m="{VIDEO}{name}-hd-m.mp4{v}" aria-hidden="true" tabindex="-1"></video>')


def film_player(w):
    """The project's own film, on the project's own page. The silent preview moves; a tap plays it with sound."""
    f, d = w['film']; hd = HD(f); loop = LOOP.get(w['slug'])
    return (f'<div class="player morph"><button type="button" data-film="{VIDEO}{hd}.mp4"{f' data-film-m="{VIDEO}{hd}-m.mp4"' if hd != f else ""} {f'data-drive="{DRIVE[f]}" ' if f in DRIVE else ""}data-poster="{{R}}assets/video/{f}.webp" data-title="{e(w["t"])}" '
            f'aria-label="Play the film: {e(w["t"])}, {d}"><img src="{{R}}assets/{SHOW.get(w["slug"], (0, w["imgs"][0]))[1]}" alt="" fetchpriority="high">'
            + (clip(loop, 'clip pre', poster=False) if loop else '') + f'<span class="pbtn">{PLAY}<span>Play film</span><i>{d}</i></span></button></div>')


def words(t):
    return ' '.join(f'<span class="wd"><span style="--i:{i}">{e(x)}</span></span>' for i, x in enumerate(t.split()))


def make():
    out = ''
    for i, (w_, line, c) in enumerate(MAKE):
        if i == 0:
            word = '<span class="mw">Measure</span><i class="ruler"></i>'
        elif i == 1:
            word = '<span class="mw ct">Cut</span><span class="mw cb" aria-hidden="true">Cut</span><i class="blade"></i>'
        elif i == 2:
            word = '<span class="mw">' + ''.join(f'<i style="--i:{k}">{ch}</i>' for k, ch in enumerate('Build')) + '</span>'
        else:
            word = '<span class="mw gold">' + ' '.join(f'<i style="--i:{k}">{x}</i>' for k, x in enumerate(w_.split())) + '</span>'
        out += (f'<div class="mk mk{i+1}">{clip(c, "clip mv")}<div class="wrap mt"><h3 class="mword"' + (f' aria-label="{e(w_)}"' if i > 1 else '')
                + f'>{word}</h3><p>{e(line)}</p></div></div>')
    return (f'<section class="make" id="make" aria-labelledby="make-h"><div class="mstage"><div class="wrap mhead"><h2 id="make-h">From workshop to opening night</h2><p class="mcount" aria-hidden="true"><b>01</b> / 04</p><ol class="mbar" aria-hidden="true"><li class="done"></li><li></li><li></li><li></li></ol></div>{out}'
            f'</div></section>')


def icon(paths):
    paths = re.sub(r'<(path|circle|rect) ', r'<\1 pathLength="1" ', paths)
    return f'<svg class="ic" viewBox="0 0 96 96" aria-hidden="true">{paths}</svg>'


def wheel():
    """The 360 from the sponsor film as an infographic: eight drawn services on a dial that clicks round to a pointer."""
    pins = ''.join(f'''<a class="pin" href="{{R}}{url}" data-t="{e(t)}" data-p="{e(line)}" aria-label="{e(t)}"><span class="pd">{icon(ic)}</span><b>{e(t)}</b></a>''' for _, t, line, img, pos, url, ic in WHEEL)
    ticks = ''.join(f'<path d="M250 {62 if k % 9 == 0 else 68}V76" transform="rotate({k * 5} 250 250)"/>' for k in range(72))
    chev = lambda d: f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>'
    return f'''<section class="orbit" id="services" data-dark data-orbit aria-label="What we do"><div class="wrap ogrid">
<div class="oside"><h2>Everything your brand needs</h2>
<div class="oshow"><span class="oicon" aria-hidden="true"></span><div><h3></h3><p></p></div><a class="more" href="{{R}}services/">See this service{ARROW}</a></div>
<div class="octl"><button type="button" class="ostep" aria-label="Previous service">{chev('M15 5l-7 7 7 7')}</button><button type="button" class="ostep" aria-label="Next service">{chev('M9 5l7 7-7 7')}</button><button type="button" class="ostop" aria-label="Pause the dial">{chev('M9 6v12M15 6v12')}{chev('M9 6l9 6-9 6z')}</button><a class="oall" href="{{R}}services/">All services</a></div></div>
<div class="dial"><svg class="oring" viewBox="0 0 500 500" aria-hidden="true"><defs><linearGradient id="ogold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#F1E2B6"/><stop offset=".5" stop-color="#C4AB6E"/><stop offset="1" stop-color="#E8D6A4"/></linearGradient></defs><g class="oticks">{ticks}</g><circle cx="250" cy="250" r="108" class="o1"/><circle cx="250" cy="250" r="108" pathLength="1" class="oarc"/></svg>
<p class="o360"><b>360</b><span>Degree marketing</span></p><div class="pins">{pins}</div></div></div></section>'''


SHOW = {b[0]: b for b in BEST}


def project(slug, k):
    w = BY[slug]; _, img, loop = SHOW.get(slug, (slug, w.get('cover', w['imgs'][0]), LOOP.get(slug)))
    tag = f'<span class="tag">{PLAY}Film</span>' if w.get('film') else ''
    return (f'<a class="pj pj{k} rv" href="{{R}}work/{slug}/"><figure><div class="par"><img src="{{R}}assets/{img}" alt="{e(w["t"])}" loading="lazy">'
            + (clip(loop, 'clip pre', poster=False) if loop else '') + f'</div>{tag}</figure><div class="pc"><h3>{e(w["t"])}</h3><p>{e(w["client"])}<span>{e(w["kind"])}, {w["y"]}</span></p></div></a>')


def kind_of(slug):
    return next((k for k, v in KIND.items() if slug in v), 'corporate')


def cover(slug):
    w = BY[slug]
    return SHOW[slug][1] if slug in SHOW else w.get('cover', w['imgs'][0])


def card(slug):
    w = BY[slug]; tag = f'<span class="tag">{PLAY}Film</span>' if w.get('film') else ''
    return (f'<a class="book" href="{{R}}work/{slug}/" data-k="{kind_of(slug)}{" film" if w.get("film") else ""}"><figure><img src="{{R}}assets/{cover(slug)}" alt="" loading="lazy">{tag}</figure>'
            f'<h2>{e(w["t"])}</h2><p>{e(w["client"])}<span>{w["y"]}</span></p></a>')


def door():
    """The way into the library: a wall of covers drifting behind one clear invitation."""
    slugs = [w['slug'] for w in WORK]
    cols = ''.join('<div class="dcol">' + ''.join(f'<img src="{{R}}assets/{cover(x)[:-5]}-640.webp" alt="" loading="lazy">' for x in slugs[i::4][:6]) + '</div>' for i in range(4))
    return (f'<section class="door" data-dark><div class="wrap"><div class="dcopy rv"><p class="dnum">{len(WORK)}</p><h2>projects in the library</h2>'
            f'<p>Conferences, launches, sport, exhibitions and weddings, sorted so you can find your kind of event.</p>'
            f'<a class="btn gold" href="{{R}}work/library/">Open the library{ARROW}</a></div></div><div class="dwall" aria-hidden="true">{cols}</div></section>')


def showcase(slugs, cls=''):
    return f'<div class="show {cls}">' + ''.join(project(s, i + 1) for i, s in enumerate(slugs)) + '</div>'


def logos(n=None):
    items = CLIENT_LOGOS[:n] if n else CLIENT_LOGOS
    return '<div class="logos" data-drift>' + ''.join(
        f'<span><img src="{{R}}assets/clients/{f}.webp" alt="{e(t)}" loading="lazy" width="{dims(f"clients/{f}.webp")[0]}" height="{dims(f"clients/{f}.webp")[1]}"></span>' for t, f in items) + '</div>'


def cta(need=''):
    q = f'?need={need}' if need else ''
    return (f'<section class="cta" data-dark><img src="{{R}}assets/wedding-stage.webp" alt="" loading="lazy"><div class="wrap rv up-in"><h2 class="up" aria-label="Have a date in the diary?">{words("Have a date in the diary?")}</h2>'
            f'<p>Send us the brief. We’ll come back with a concept and a budget.</p>'
            f'<div class="btns"><a class="btn gold" href="{{R}}contact/{q}">Start a project{ARROW}</a>'
            f'<a class="btn ghost" href="{WA_LINK}" rel="noopener">WhatsApp us</a></div></div></section>')


def showing():
    """Names the project on screen in the hero film, with one bar per shot. site.js keeps it in step."""
    s0, t0, p0 = HERO[0]
    data = e(json.dumps([[f'{BASE}work/{s}/', t, p] for s, t, p in HERO], ensure_ascii=False))
    return (f'<a class="now" href="{{R}}work/{s0}/" data-now="{data}" data-stills="{{R}}assets/video/hero-"><span class="bars" aria-hidden="true">{"<i></i>" * len(HERO)}</span>'
            f'<b>{e(t0)}</b><span class="np">{e(p0)}</span>{ARROW}</a>')


def phero(h1, lead, extra=''):
    return f'<section class="phero"><div class="wrap"><h1 aria-label="{h1}">{words(h1)}</h1><p class="lead">{lead}</p>{extra}</div></section>'


def caps():
    return '<ul class="caps rv">' + ''.join(f'<li>{e(c)}</li>' for c in CAPABILITIES) + '</ul>'


PAUSE = '<button class="motion mpause" type="button" aria-pressed="false" aria-label="Pause the moving pictures"><span></span></button>'


def build():
    pages = []
    best = [b[0] for b in BEST]
    why = ''.join(f'<div class="rv"><h3>{e(a)}</h3><p>{e(b)}</p></div>' for a, b in WHY)
    steps = ''.join(f'<li class="rv"><h3>{e(a)}</h3><p>{e(b)}</p></li>' for a, b in STEPS)
    # ---------- Home ----------
    home = f'''<section class="hero" data-over data-dark>
{clip('hero', 'reel clip', first=True)}
<div class="shade" aria-hidden="true"></div>
<div class="wrap hcopy"><h1 aria-label="{e(BRAND_LINE)}">{words(BRAND_LINE)}</h1>
<p>Events, exhibitions and branding in Tanzania.</p>
<div class="btns"><a class="btn gold" href="{{R}}work/">See our work{ARROW}</a><a class="btn ghost" href="{WA_LINK}" rel="noopener">WhatsApp us</a></div></div>
{showing()}
{PAUSE}
</section>
<section class="say"><div class="wrap"><p class="fill" data-fill>{e(STATEMENT)}</p></div></section>
{wheel()}
<section class="work" id="work"><div class="wrap">{head('Selected work', 'work/', 'All our work')}{showcase(best[:5])}</div></section>
{make()}
<section class="whys" id="why"><div class="wrap">{head('One partner from the brief to the breakdown', 'about/', 'About us')}<div class="why">{why}</div></div></section>
<section class="trust" id="clients"><div class="wrap">{head('Brands and institutions we work for', 'clients/', 'All clients')}{logos(10)}</div></section>
{cta()}'''
    pages.append(page('', 'Trinity Mark | Events, exhibitions and branding in Tanzania',
                      'Trinity Mark Solutions designs, builds and runs events, exhibitions, branding and activations for Tanzania’s banks, brands and institutions.', home))
    # ---------- Work ----------
    body = f'''{phero('Our work', f'A few of our favourites. Open one to see the pictures and its film, or see all {len(WORK)} projects in the library.')}
<section class="work first"><div class="wrap"><h2 class="sr">Featured projects</h2>{showcase(best[:7])}</div></section>
{door()}
<section class="aftersec"><div class="wrap"><p class="after rv">See more of our days on site on <a href="{INSTAGRAM}" rel="noopener">Instagram</a>.</p></div></section>{cta()}'''
    pages.append(page('work/', 'Our work | Trinity Mark Solutions',
                      'Selected projects from Trinity Mark Solutions: conferences, launches, festival stands, comedy shows and weddings in Tanzania, with films.',
                      body, og=share('insta-hall.webp', 'work'), active='work/', crumbs=[('work/', 'Work')]))
    # ---------- Library ----------
    order = best + [w['slug'] for w in WORK if w['slug'] not in best]
    films = sum(1 for w in WORK if w.get('film'))
    chips = ''.join(f'<button type="button" data-f="{k}" aria-pressed="{"true" if k == "all" else "false"}">{e(t)}<i>{n}</i></button>' for k, t, n in
                    [('all', 'All', len(WORK))] + [(k, t, sum(kind_of(w['slug']) == k for w in WORK)) for k, t in LIBRARY] + [('film', 'With a film', films)])
    body = f'''<section class="phero lib-top"><div class="wrap"><a class="back" href="{{R}}work/">Our work</a><h1 aria-label="The library">{words("The library")}</h1><p class="lead">Pick your kind of event and see what we built.</p></div></section>
<section class="lib" data-lib><div class="libbar"><div class="wrap" role="group" aria-label="Show">{chips}</div></div>
<p class="sr" aria-live="polite"></p><div class="wrap shelf">{''.join(card(x) for x in order)}</div></section>{cta()}'''
    pages.append(page('work/library/', 'Project library | Trinity Mark Solutions',
                      f'All {len(WORK)} projects by Trinity Mark Solutions in Tanzania: conferences, launches, sport, festivals, exhibitions, weddings and celebrations.',
                      body, og=share('insta-hall.webp', 'work'), active='work/', crumbs=[('work/', 'Work'), ('work/library/', 'Library')]))
    # ---------- Projects ----------
    for w in WORK:
        i = best.index(w['slug']) if w['slug'] in best else -1
        nxt = BEST[(i + 1) % len(BEST)]; n = BY[nxt[0]]
        shots = w['imgs'][1:]
        gal = ''.join(f'<figure class="rv"><div class="par"><img src="{{R}}assets/{im}" alt="{e(w["t"])}, {SEEN.get(im[:-5].split("-")[-1], f"photo {k+2}")}" loading="lazy"></div></figure>' for k, im in enumerate(shots))
        facts = ''.join(f'<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>' for a, b in [('Client', w['client'])] + w['facts'])
        built = ''.join(f'<li>{e(b)}</li>' for b in w['built'])
        lead_img = f'<section class="lead-img"><div class="wrap"><figure class="soft morph"><img src="{{R}}assets/{w["imgs"][0]}" alt="{e(w["t"])}" fetchpriority="high"></figure></div></section>'
        top = lead_img if not w.get('film') else f'<section class="lead-img"><div class="wrap">{film_player(w)}</div></section>'
        first = '' if not w.get('film') else f'<figure class="rv"><div class="par"><img src="{{R}}assets/{w["imgs"][0]}" alt="{e(w["t"])}" loading="lazy"></div></figure>'
        body = f'''<section class="phero case-top"><div class="wrap"><a class="back" href="{{R}}work/">Our work</a><h1 aria-label="{e(w["t"])}">{words(w["t"])}</h1><p class="lead">{e(w["client"])}, {e(w["where"])}</p></div></section>
{top}
<section class="story"><div class="wrap"><div class="rv"><p class="big">{e(w["brief"])}</p><h2>What we built</h2><ul class="built">{built}</ul></div>
<aside class="rv"><dl class="facts">{facts}</dl><a class="btn violet" href="{{R}}contact/">Plan something similar{ARROW}</a></aside></div></section>
{f'<section class="gal g{len(shots) + bool(first)}"><div class="wrap">{first}{gal}</div></section>' if first or gal else ''}
<a class="next" data-dark href="{{R}}work/{n["slug"]}/"><img src="{{R}}assets/{nxt[1]}" alt="" loading="lazy"><span class="wrap"><i>Next project</i><b>{e(n["t"])}{ARROW}</b></span></a>'''
        pages.append(page(f'work/{w["slug"]}/', f'{w["t"]} | Trinity Mark Solutions', f'{w["t"]} ({w["y"]}) for {w["client"]}: {w["brief"]}', body,
                          og=share(w['imgs'][0], w['slug']), active='work/', crumbs=[('work/', 'Work'), (f'work/{w["slug"]}/', w['t'])], film=w if w.get('film') else None))
    # ---------- Services ----------
    rows = ''.join(f'''<article class="srow rv" id="{s["id"]}"><a href="{{R}}services/{s["id"]}/" tabindex="-1" aria-hidden="true"><figure>{clip("svc-" + s["id"])}</figure></a>
<div><h2><a href="{{R}}services/{s["id"]}/">{e(s["t"])}</a></h2><p>{e(s["p"])}</p><a class="more" href="{{R}}services/{s["id"]}/" aria-label="More on {e(s["t"].lower())}">See the work{ARROW}</a></div></article>''' for s in SERVICES)
    extra = ''.join(f'''<article class="xs rv" id="{i}"><figure><img src="{{R}}assets/{img}" alt="" loading="lazy" style="object-position:{pos}"></figure>{icon(ic)}<h3>{e(t)}</h3><p>{e(line)}</p><a class="more" href="{{R}}contact/" aria-label="Ask about {e(t.lower())}">Ask about this{ARROW}</a></article>'''
                    for i, t, line, img, pos, url, ic in WHEEL if '#' in url)
    body = f'''{phero('Everything your event needs, under one roof', 'We design, print, build and run it ourselves, so one team answers for the whole event.')}
<section class="first"><div class="wrap srows">{rows}</div></section>
<section class="extras"><div class="wrap">{head('And everything around it')}<div class="xgrid">{extra}</div></div></section>
<section class="deep" data-dark data-grow><div class="wrap">{head('Four steps from brief to show day')}<ol class="steps">{steps}</ol></div></section>
<section><div class="wrap">{head('One team, every trade')}{caps()}</div></section>{cta()}'''
    pages.append(page('services/', 'Services | Trinity Mark Solutions',
                      'Events and conferences, exhibitions and stands, branding and printing, and brand activations, delivered by Trinity Mark Solutions in Tanzania.',
                      body, og=share('kilimo-hall.webp', 'services'), active='services/', crumbs=[('services/', 'Services')]))
    for s in SERVICES:
        others = ''.join(f'<a href="{{R}}services/{o["id"]}/">{e(o["t"])}</a>' for o in SERVICES if o is not s)
        body = f'''<section class="hero shero" data-over data-dark>{clip("svc-" + s["id"], "reel clip", first=True)}<div class="shade" aria-hidden="true"></div>
<div class="wrap hcopy"><h1 aria-label="{e(s["t"])}">{words(s["t"])}</h1><p>{e(s["p"])}</p>
<div class="btns"><a class="btn gold" href="{{R}}contact/?need={s["id"]}">Ask for a quote{ARROW}</a><a class="btn ghost" href="{WA_LINK}" rel="noopener">WhatsApp us</a></div></div>{PAUSE}</section>
<section class="work"><div class="wrap">{head('Projects that show it', 'work/', 'All our work')}{showcase(SERVICE_WORK[s["id"]], 'three')}</div></section>
<section class="deep" data-dark data-grow><div class="wrap">{head('Four steps from brief to show day')}<ol class="steps">{steps}</ol></div></section>
<section class="others"><div class="wrap"><h2>Also from Trinity</h2><div>{others}</div></div></section>{cta(s["id"])}'''
        pages.append(page(f'services/{s["id"]}/', f'{s["t"]} in Tanzania | Trinity Mark', s['p'], body, og=share(s['img'], 'service-' + s['id']),
                          active='services/', crumbs=[('services/', 'Services'), (f'services/{s["id"]}/', s['t'])]))
    # ---------- Clients ----------
    body = f'''{phero('Brands and institutions we work for', 'Banks, telecoms, global drinks brands, government, the church and development partners.')}
<section class="first"><div class="wrap">{logos().replace('class="logos"', 'class="logos six"')}</div></section>
<section class="work paper"><div class="wrap">{head('Work we did for them', 'work/', 'All our work')}{showcase(['branch-managers-conference-2026', 'caf-chan-2025', 'instaprenyua-2026'], 'three')}</div></section>{cta()}'''
    pages.append(page('clients/', 'Clients | Trinity Mark Solutions',
                      'Clients of Trinity Mark Solutions include CRDB Bank, Huawei, Tecno, Halotel, Absa, NBC, UNDP, KKKT, Puma Energy, TCRA, Sika and Knauf.',
                      body, og=share('chan-1.webp', 'clients'), active='clients/', crumbs=[('clients/', 'Clients')]))
    # ---------- About ----------
    leaders = ''.join(f'<div class="leader rv"><figure><img src="{{R}}assets/{l["img"]}" alt="{e(l["n"])}, {e(l["r"])}, Trinity Mark Solutions" loading="lazy"></figure><h3>{e(l["n"])}</h3><p>{e(l["r"])}</p></div>' for l in LEADERS)
    team = ''.join(f'<div class="person rv"><figure><div class="par"><img src="{{R}}assets/{t["img"]}" alt="{e(t["t"])} at a Trinity event" loading="lazy"></div></figure><h3>{e(t["t"])}</h3><p>{e(t["p"])}</p></div>' for t in TEAM)
    body = f'''{phero('One team, from the first idea to the last guest out', 'Trinity Mark Solutions is an events and brand experience company in Dar es Salaam.')}
<section class="lead-img"><div class="wrap"><figure class="rv soft"><img src="{{R}}assets/team-carry.webp" alt="The Trinity team carrying a purple event arch into place together" fetchpriority="high"></figure></div></section>
<section class="story"><div class="wrap"><div class="rv"><p class="big">We turn a brief into a live moment people remember, for banks, brands, government and civil society.</p></div>
<div class="rv"><p>One team handles the whole job: strategy and concept, design, printing and fabrication, the build, and the crews who run the day.</p><p>Behind the events, we also advise on communication and go-to-market, and supply branded goods through trusted partners.</p><div class="btns">{PROFILE}</div></div></div></section>
<section class="deep" data-dark data-grow><div class="wrap">{head('Leadership')}<div class="leaders">{leaders}</div></div></section>
<section><div class="wrap">{head('The people on the ground')}<div class="team">{team}</div></div></section>
<section class="paper"><div class="wrap">{head('One team, every trade')}{caps()}</div></section>{cta()}'''
    pages.append(page('about/', 'About | Trinity Mark Solutions',
                      'Trinity Mark Solutions is a Dar es Salaam events and brand experience company with its own ambassadors, ushers and production crews.',
                      body, og=share('team-carry.webp', 'about-carry'), active='about/', crumbs=[('about/', 'About')]))
    # ---------- Contact ----------
    rq = ' <b class="rq" aria-hidden="true">*</b>'
    body = f'''{phero('Tell us about your event', 'We usually reply within a working day. For anything urgent, WhatsApp is fastest.')}
<section class="first"><div class="wrap contact">
<form class="form rv" id="brief" data-wa="{WA}" data-email="{EMAIL}" data-api="{ENQUIRY_API}">
<div class="two"><label><span>Your name{rq}</span><input name="name" autocomplete="name" required></label>
<label><span>Organisation</span><input name="org" autocomplete="organization"></label></div>
<div class="two"><label><span>Phone or email{rq}</span><input name="reach" required></label>
<label><span>Event date</span><input name="date" placeholder="e.g. 14 March 2027"></label></div>
<div class="two"><label><span>Venue or city</span><input name="place" placeholder="e.g. Dar es Salaam"></label>
<label><span>Expected guests</span><input name="guests" inputmode="numeric" placeholder="e.g. 300"></label></div>
<div class="two"><label><span>What do you need?</span><select name="need">{''.join(f'<option data-id="{k}">{v}</option>' for k, v in SERVICE_NEED.items())}<option>Something else</option></select></label>
<label><span>Budget, if you have one</span><input name="budget" placeholder="e.g. TZS 20 million"></label></div>
<label><span>Tell us more</span><textarea name="msg" rows="5" placeholder="The occasion, your theme, anything you already know"></textarea></label>
<label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
<div class="btns"><button class="btn gold" type="submit" name="via" value="site">Send enquiry</button><button class="btn violet" type="submit" name="via" value="wa">Send on WhatsApp</button><button class="btn line" type="submit" name="via" value="email">Send by email</button></div>
<p class="fstat" id="fstat" role="status" aria-live="polite" tabindex="-1" hidden></p>
<p class="note">Send enquiry reaches our team straight away. The WhatsApp and email buttons open your own app with the message filled in, so nothing is sent until you press send there.</p>
</form>
<aside class="rv" data-dark><dl class="facts big">
<div><dt>Call or WhatsApp</dt><dd><a href="tel:{PHONE.replace(' ', '')}">{PHONE}</a><br><a href="tel:{PHONE_2.replace(' ', '')}">{PHONE_2}</a></dd></div>
<div><dt>Email</dt><dd><a href="mailto:{EMAIL}">{EMAIL}</a></dd></div>
<div><dt>Office</dt><dd>{e(ADDRESS)}<br><a class="more" href="https://www.google.com/maps/search/?api=1&amp;query=26+Hekima+Street+Dar+es+Salaam" rel="noopener">Open in Google Maps{ARROW}</a></dd></div></dl></aside>
</div></section>'''
    pages.append(page('contact/', 'Contact | Trinity Mark Solutions',
                      'Contact Trinity Mark Solutions in Dar es Salaam: call or WhatsApp +255 769 842 911, email info@trinitymark.co.tz, or send your event brief.',
                      body, og=share('insta-hall-3.webp', 'contact'), active='contact/', crumbs=[('contact/', 'Contact')]))
    # ---------- 404 (served by the host for any address that does not exist) ----------
    body = phero('This page is not here', 'The address may have changed. Here is where you can go next.',
                 f'<div class="btns"><a class="btn violet" href="{{R}}">Home</a><a class="btn line" href="{{R}}work/">Our work</a><a class="btn line" href="{{R}}contact/">Contact</a></div>').replace('phero"', 'phero lost"')
    page('404/', 'Page not found | Trinity Mark Solutions', 'This page could not be found.', body, active='404', noindex=True, dest=os.path.join(OUT, '..', '404.html'))
    # ---------- sitemap / robots ----------
    share('insta-hall.webp', 'home')
    urls = ''.join(f'<url><loc>{SITE}/{p}</loc><lastmod>{date.today().isoformat()}</lastmod><changefreq>monthly</changefreq></url>' for p in pages)
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    # crawlers only read robots.txt at the root of the address
    for where in (OUT, os.path.join(OUT, '..')):
        open(os.path.join(where, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    print('pages', len(pages))


if __name__ == '__main__':
    build()
