/* Trinity Mark Solutions: site behaviour. Small, no libraries. */
(function () {
  var d = document, w = window, root = d.documentElement;
  var all = function (q, el) { return [].slice.call((el || d).querySelectorAll(q)); };
  var mm = function (q) { return w.matchMedia && w.matchMedia(q).matches; };
  var reduce = mm('(prefers-reduced-motion: reduce)'), small = mm('(max-width: 700px)');
  var watcher = 'IntersectionObserver' in w;

  /* menu */
  var nav = d.getElementById('nav'), menu = d.getElementById('menu'), over = d.body.classList.contains('over'), lastY = w.scrollY;
  function setMenu(open) {
    nav.classList.toggle('open', open); root.classList.toggle('locked', open);
    all('main,.foot,.wa,.chat-menu').forEach(function (x) { x.inert = open; }); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  menu.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
  w.addEventListener('resize', function () { if (w.innerWidth > 900 && nav.classList.contains('open')) setMenu(false); });
  nav.addEventListener('focusin', function () { nav.classList.remove('tuck'); });
  function navState() {
    var y = w.scrollY, hero = d.querySelector('.hero');
    nav.classList.toggle('solid', over ? y > hero.offsetHeight - 80 : y > 8);
    if (Math.abs(y - lastY) > 6) { nav.classList.toggle('tuck', y > lastY && y > 240 && !nav.classList.contains('open')); lastY = y; }
  }

  /* things arrive as you reach them */
  var rv = all('.rv');
  if (watcher && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: small ? '0px 0px 6% 0px' : '0px 0px -9% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* silent clips: load and play only on screen; stills stay on data saver or reduced motion */
  var save = navigator.connection && navigator.connection.saveData, still = reduce || save, paused = false, clips = all('video.clip');
  function poster(v) { var p = small ? v.dataset.posterM : v.dataset.poster; if (p && v.getAttribute('poster') !== p) v.poster = p; }
  function run(v) {
    var scene = v.closest('.mk');
    if (still || paused || !v.seen || (scene && sc.length && sc.indexOf(scene) !== cur)) { v.pause(); return; }
    if (!v.getAttribute('src')) {
      var u = small && v.dataset.srcM ? v.dataset.srcM : v.dataset.src;
      v.src = u;
    }
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  clips.forEach(function (v) { v.muted = true; v.addEventListener('playing', function () { v.classList.add('playing'); }); });
  if (watcher) {
    var po = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { poster(e.target); po.unobserve(e.target); } }); }, { rootMargin: '700px 0px' });
    clips.forEach(function (v) { po.observe(v); });
    var watch = function () {
      var vo = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.seen = e.isIntersecting && (!small || e.intersectionRatio >= .3 || !!e.target.closest('.mk')); run(e.target); }); }, small ? { threshold: .3 } : { rootMargin: '60px 0px' });
      if (!still) clips.forEach(function (v) { vo.observe(v); });
    };
    if (d.readyState === 'complete') watch(); else w.addEventListener('load', watch);
    /* the hero film does not wait for the rest of the page */
    clips.forEach(function (v) { if (v.classList.contains('reel')) { v.seen = true; poster(v); run(v); if (d.getElementById('intro') && !root.classList.contains('nointro')) setTimeout(function () { if (v.currentTime < 1.4) v.currentTime = 0; }, 800); } });
  } else clips.forEach(poster);
  all('.motion').forEach(function (b) {
    if (still) { b.hidden = true; return; }
    b.addEventListener('click', function () {
      paused = !paused; root.classList.toggle('resting', paused); clips.forEach(run); b.setAttribute('aria-pressed', paused);
      b.setAttribute('aria-label', paused ? 'Play the moving pictures' : 'Pause the moving pictures');
    });
  });

  /* the hero names the project on screen; if the film cannot load, its stills take over in the same rhythm */
  (function () {
    var now = d.querySelector('[data-now]'), reel = d.querySelector('.home .reel');
    if (!now || !reel) return;
    var SHOT = 2.15, list = JSON.parse(now.dataset.now), bars = all('i', now), at = 0, slides = null, t0 = 0, held = 0;
    var show = function (i, p) {
      bars.forEach(function (b, k) { b.style.setProperty('--p', k < i ? 1 : k === i ? p.toFixed(3) : 0); });
      if (i === at) return;
      at = i; now.href = list[i][0]; now.querySelector('b').textContent = list[i][1]; now.querySelector('.np').textContent = list[i][2];
      now.classList.remove('swap'); void now.offsetWidth; now.classList.add('swap');
      if (slides) slides.forEach(function (x, k) { x.classList.toggle('on', k === i); if (k === (i + 1) % list.length && !x.src) x.src = x.dataset.s; });
    };
    var tick = function (ts) {
      if (slides) { if (!t0) t0 = ts; if (paused || !reel.seen) t0 += ts - held; held = ts; var q = (ts - t0) / (SHOT * 1700); show(Math.floor(q) % list.length, q % 1); }
      else if (!reel.paused) { var x = (reel.currentTime + .17) / SHOT; show(Math.floor(x) % list.length, x % 1); }
      w.requestAnimationFrame(tick);
    };
    reel.addEventListener('error', function () {
      if (slides || still) return;
      var box = d.createElement('div'); box.className = 'slides'; box.setAttribute('aria-hidden', 'true');
      slides = list.map(function (_, k) { var m = new Image(); m.alt = ''; m.dataset.s = now.dataset.stills + k + (small ? '-m' : '') + '.webp'; box.appendChild(m); return m; });
      slides[0].src = slides[0].dataset.s; slides[1].src = slides[1].dataset.s; slides[0].classList.add('on'); at = 0; reel.after(box);
    });
    if (still) show(0, 1); else w.requestAnimationFrame(tick);
  })();

  /* the sentence that darkens word by word */
  var fill = d.querySelector('[data-fill]'), bits = [];
  if (fill && !reduce) {
    var t = fill.textContent.trim(); fill.textContent = '';
    t.split(/\s+/).forEach(function (x) { var s = d.createElement('span'); s.textContent = x; s.className = 'off'; fill.appendChild(s); fill.appendChild(d.createTextNode(' ')); bits.push(s); });
  }

  /* measure, cut, build, alive: one pinned stage; the scenes crossfade in turn as you scroll (reduced motion: four still panels) */
  var make = d.getElementById('make'), sc = [], cur = -1, shown = -1, mnum, mbars = [];
  if (make && !reduce) { make.classList.add('live'); sc = all('.mk', make); mnum = make.querySelector('.mcount b'); mbars = all('.mbar li', make); }
  var line = d.createElement('i'); line.className = 'thread'; line.setAttribute('aria-hidden', 'true'); if (!reduce) d.body.appendChild(line);

  /* on phones the client logos drift past in one band */
  var row = d.querySelector('.trust .logos');
  if (row && small && !reduce) {
    var band = d.createElement('div'); band.className = 'drift'; row.parentNode.insertBefore(band, row); band.appendChild(row);
    all('span', row).forEach(function (x) { var c = x.cloneNode(true); c.setAttribute('aria-hidden', 'true'); row.appendChild(c); });
    all('img', row).forEach(function (x) { x.loading = 'eager'; });
    band.addEventListener('touchstart', function () { root.classList.add('resting'); }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (t) { band.addEventListener(t, function () { if (!paused) root.classList.remove('resting'); }, { passive: true }); });
  }

  /* everything tied to scrolling runs once a frame */
  var grow = reduce ? null : d.querySelector('[data-grow]'), home = !reduce && d.querySelector('.home .hero');
  var pars = reduce || small ? [] : all('.par'), tick = false;
  function frame() {
    tick = false; navState();
    var h = w.innerHeight;
    pars.forEach(function (p) {
      var r = p.parentNode.getBoundingClientRect();
      if (r.bottom > -100 && r.top < h + 100) p.style.setProperty('--p', (((r.top + r.height / 2) / h - .5) * -r.height * .1).toFixed(1) + 'px');
    });
    if (grow) { var g = grow.getBoundingClientRect(); grow.style.setProperty('--g', Math.min(1, Math.max(0, (g.top - h * .25) / (h * .7))).toFixed(3)); }
    if (home && w.scrollY < h) home.style.setProperty('--h', (w.scrollY / h).toFixed(3));
    if (bits.length) {
      var f = fill.getBoundingClientRect(), n = Math.round((h * .86 - f.top) / (f.height + h * .28) * bits.length);
      bits.forEach(function (s, i) { s.classList.toggle('off', i >= n); });
    }
    if (sc.length) {
      var mr = make.getBoundingClientRect(), span = Math.max(1, mr.height - h), k = Math.min(sc.length - 1, Math.max(0, Math.floor(-mr.top / span * sc.length)));
      var now = mr.top > h || mr.bottom < 0 ? -1 : k;
      if (k !== shown) {
        shown = k;
        sc.forEach(function (x, i) { x.classList.toggle('cur', i === k); });
        mbars.forEach(function (b, i) { b.classList.toggle('done', i <= k); });
        if (mnum) mnum.textContent = '0' + (k + 1);
      }
      if (now > -1 && mr.top < h * .45) sc[k].classList.add('on');
      if (now !== cur) { cur = now; clips.forEach(function (v) { if (make.contains(v)) run(v); }); }
    }
    var full = root.scrollHeight - h; line.style.setProperty('--t', full > 0 ? Math.min(1, w.scrollY / full).toFixed(4) : 0);
  }
  function ask() { if (!tick) { tick = true; requestAnimationFrame(frame); } }
  w.addEventListener('scroll', ask, { passive: true }); w.addEventListener('resize', ask); frame();

  /* the picture you tap travels into its own page (browsers that support it) */
  all('.pj, a.next').forEach(function (a) {
    a.addEventListener('click', function () {
      all('.morph').forEach(function (m) { m.style.viewTransitionName = 'none'; });
      (a.querySelector('figure') || a.querySelector('img')).style.viewTransitionName = 'shot';
    });
  });
  w.addEventListener('pageshow', function (e) { if (e.persisted) all('.pj figure, a.next img, .morph').forEach(function (x) { x.style.viewTransitionName = ''; }); });

  /* the library: choose a kind of event */
  all('[data-lib]').forEach(function (lib) {
    var chips = all('.libbar button', lib), books = all('.book', lib), say = lib.querySelector('.sr');
    function show(f, jump) {
      var n = 0;
      function go() {
        books.forEach(function (b) { var on = f === 'all' || b.dataset.k.split(' ').indexOf(f) > -1; b.hidden = !on; if (on) n++; });
        chips.forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.f === f); });
        if (jump) say.textContent = n + (n === 1 ? ' project' : ' projects');
      }
      if (d.startViewTransition && !reduce && jump) d.startViewTransition(go); else go();
      if (jump) {
        try { history.replaceState(history.state, '', f === 'all' ? location.pathname : '#' + f); } catch (e) {}
        var top = lib.getBoundingClientRect().top + w.scrollY; if (w.scrollY > top) w.scrollTo({ top: top });
      }
    }
    chips.forEach(function (c) { c.addEventListener('click', function () { show(c.dataset.f, true); }); });
    function fromLink() { var want = location.hash.slice(1); if (chips.some(function (c) { return c.dataset.f === want; })) show(want); }
    fromLink(); w.addEventListener('hashchange', fromLink);
    lib.style.setProperty('--navh', nav.offsetHeight - 1 + 'px');
  });

  /* project film: plays right here, with sound, after a tap */
  all('[data-film]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = d.createElement('video');
      v.className = 'full'; v.controls = true; v.playsInline = true; v.poster = b.dataset.poster; v.setAttribute('aria-label', b.dataset.title);
      var old = b.querySelector('video'); if (old) { old.pause(); clips.splice(clips.indexOf(old), 1); }
      /* our own copy first, then the lighter copy, then the same film in Google Drive */
      var tries = small ? [b.dataset.filmM, b.dataset.film] : [b.dataset.film, b.dataset.filmM], k = 0; tries = tries.filter(Boolean);
      v.addEventListener('error', function () {
        if (++k < tries.length) { v.src = tries[k]; v.play().catch(function () {}); return; }
        if (!b.dataset.drive) return;
        var f = d.createElement('iframe'); f.className = 'full'; f.title = b.dataset.title; f.allow = 'autoplay; fullscreen'; f.allowFullscreen = true;
        f.src = 'https://drive.google.com/file/d/' + b.dataset.drive + '/preview'; v.replaceWith(f); f.focus();
      });
      v.src = tries[0];
      b.replaceWith(v); v.focus();
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  });

  /* contact form: "Send enquiry" posts it to Trinity; the other two open WhatsApp or email with the brief filled in */
  var f = d.getElementById('brief');
  if (f) {
    var need = /[?&]need=([a-z]+)/.exec(w.location.search), opt = need && f.querySelector('option[data-id="' + need[1] + '"]'), born = Date.now(), busy = false;
    var stat = d.getElementById('fstat'), sendBtn = f.querySelector('button[value="site"]');
    if (opt) opt.selected = true;
    function say(ok, msg) { stat.hidden = false; stat.className = 'fstat ' + (ok ? 'ok' : 'bad'); stat.textContent = msg; stat.focus({ preventScroll: true }); if (stat.getBoundingClientRect().bottom > w.innerHeight) stat.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var via = (ev.submitter && ev.submitter.value) || 'site', v = function (n) { return (f.elements[n].value || '').trim(); };
      var row = function (l, n) { return v(n) ? l + ': ' + v(n) : ''; };
      if (via === 'site') {
        if (busy) return;
        var reach = v('reach'), details = [row('Event date', 'date'), row('Venue or city', 'place'), row('Guests', 'guests'), row('Need', 'need'), row('Budget', 'budget')].filter(Boolean).join('\n');
        var body = { name: v('name'), company: v('org'), phone: reach.indexOf('@') < 0 ? reach : '', email: reach.indexOf('@') > -1 ? reach : '',
          message: [details, v('msg')].filter(Boolean).join('\n\n'), summary: v('msg') || v('need'), page: location.pathname + location.search, website: v('website'), took: Date.now() - born };
        busy = true; sendBtn.disabled = true; sendBtn.textContent = 'Sending…'; stat.hidden = true;
        var done = function (ok, msg) { busy = false; sendBtn.disabled = false; sendBtn.textContent = 'Send enquiry'; say(ok, msg); if (ok) f.reset(); };
        var ctl = 'AbortController' in w ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
        fetch(f.dataset.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
          .then(function (x) {
            clearTimeout(timer);
            if (x.r.ok && x.j.ok) done(true, 'Thank you. Your enquiry has reached our team and we will reply within a working day.');
            else done(false, (x.j && x.j.error ? x.j.error + ' ' : 'Sorry, your enquiry did not go through. ') + 'You can also use the WhatsApp or email button above.');
          })
          .catch(function () { clearTimeout(timer); done(false, 'Sorry, we could not send your enquiry just now. Please try again, or use the WhatsApp or email button above.'); });
        return;
      }
      var lines = ['Hello Trinity Mark,', '', row('Name', 'name'), row('Organisation', 'org'), row('Contact', 'reach'), row('Event date', 'date'), row('Venue or city', 'place'),
        row('Guests', 'guests'), row('Need', 'need'), row('Budget', 'budget'), '', v('msg')].filter(function (x, i) { return x !== '' || i === 1 || i === 10; });
      var text = encodeURIComponent(lines.join('\n'));
      w.location.href = via === 'email'
        ? 'mailto:' + f.dataset.email + '?subject=' + encodeURIComponent('Event brief from ' + v('name')) + '&body=' + text
        : 'https://wa.me/' + f.dataset.wa + '?text=' + text;
    });
  }

  /* the WhatsApp button steps aside where the page shows its own, and at the footer */
  var wa = d.querySelector('.wa'), own = all('section.cta, .hero .btns, .form .btns, .foot' + (small ? ', .oshow' : '')), on = [];
  if (wa && own.length && watcher) {
    var wo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var i = on.indexOf(e.target); if (e.isIntersecting && i < 0) on.push(e.target); if (!e.isIntersecting && i > -1) on.splice(i, 1); });
      rest();
    });
    own.forEach(function (x) { if (!x.closest('.nav')) wo.observe(x); });
  }
  /* it hides while the page moves, then comes back in a clear spot: never over words, buttons, fields or logos */
  var gap = small ? 12 : 20;
  function clearSpot() {
    var W = wa.offsetWidth, x = w.innerWidth - gap - W - 6, H = w.innerHeight, zone = H - gap - W - 180, taken = [], r = d.createRange(), n;
    var add = function (b) { if (b.width && b.height && b.right > x && b.bottom > zone - 6 && b.top < H) taken.push([b.top, b.bottom]); };
    var walk = d.createTreeWalker(d.body, 4);
    while ((n = walk.nextNode())) {
      if (!n.data.trim() || wa.contains(n)) continue;
      var p = n.parentElement, o = p.getBoundingClientRect();
      if (o.bottom < zone - 60 || o.top > H + 60 || /^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(p.tagName) || getComputedStyle(p).visibility === 'hidden') continue;
      r.selectNodeContents(n); [].forEach.call(r.getClientRects(), add);
    }
    all('main button, main .btn, main input, main select, main textarea').forEach(function (q) { add(q.getBoundingClientRect()); });
    all('main img').forEach(function (q) { var b = q.getBoundingClientRect(); if (b.width < 200) add(b); });
    for (var up = 0; up <= 180; up += 12) {
      var top = H - gap - up - W - 6, end = top + W + 12;
      if (!taken.some(function (t) { return t[1] > top && t[0] < end; })) return up;
    }
    return -1;
  }
  var idle, again;
  function place() {
    var up = on.length ? -1 : clearSpot(), at = up < 0 ? '' : gap + up + 'px';
    if (up < 0) { wa.classList.add('away'); return; }
    if (wa.classList.contains('away')) { wa.style.bottom = at; wa.classList.remove('away'); }
    else if (wa.style.bottom !== at) { wa.classList.add('away'); clearTimeout(again); again = setTimeout(place, 380); }
  }
  function rest() { wa.classList.add('away'); clearTimeout(idle); clearTimeout(again); idle = setTimeout(function () { place(); again = setTimeout(place, 900); }, 380); }
  if (wa) { rest(); w.addEventListener('scroll', rest, { passive: true }); w.addEventListener('resize', rest); w.addEventListener('load', rest); }

  /* the 360 dial: eight services click round to the pointer; tap, drag or use the arrows */
  var orb = d.querySelector('[data-orbit]');
  if (orb && !reduce) (function () {
    var dial = orb.querySelector('.dial'), pins = all('.pin', orb), show = orb.querySelector('.oshow'), arc = orb.querySelector('.oarc'), stop = orb.querySelector('.ostop'), go = all('.ostep', orb);
    var N = pins.length, STEP = Math.PI * 2 / N, HOLD = 3200, a = 0, goal = 0, held = false, over = false, halted = false, inView = false, last = 0, raf = 0, cur = -1, t = 0, R, at, moved = 0, p0, a0, vel = 0, pt;
    orb.classList.add('live');
    function size() { var W = dial.clientWidth, side = mm('(min-width: 1161px)'); at = side ? Math.PI : Math.PI / 2; R = side ? 168 : Math.min(122, W * .34); dial.style.setProperty('--r', R + 'px'); draw(); }
    function draw() {
      for (var i = 0; i < N; i++) {
        var g = at + i * STEP - a, c = Math.cos(g), s = Math.sin(g), off = Math.abs(((i * STEP - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI), near = Math.max(0, 1 - off / STEP);
        pins[i].style.transform = 'translate3d(' + (c * R).toFixed(2) + 'px,' + (s * R).toFixed(2) + 'px,0) scale(' + (1 + near * .3).toFixed(3) + ')';
        var b = pins[i].lastElementChild; b.style.transform = 'translate(-50%,-50%) translate(' + (c * 45).toFixed(1) + 'px,' + (s * 53).toFixed(1) + 'px) translateX(' + (c * 50).toFixed(1) + '%)'; b.style.opacity = (1 - near).toFixed(2);
      }
    }
    function pick(i) {
      if (i === cur) return; if (cur > -1) pins[cur].classList.remove('on');
      cur = i; pins[i].classList.add('on'); t = 0;
      var from = pins[i]; show.querySelector('.oicon').innerHTML = from.querySelector('.ic').outerHTML; show.querySelector('h3').textContent = from.dataset.t; show.querySelector('p').textContent = from.dataset.p; show.querySelector('.more').href = from.href;
      show.classList.remove('swap'); void show.offsetWidth; show.classList.add('swap');
    }
    function turn(i) { goal = (i + Math.round((a / STEP - i) / N) * N) * STEP; vel = 0; t = 0; pick(i); wake(); }
    function step(n) { turn(((cur + n) % N + N) % N); }
    function tick(now) {
      raf = 0; var dt = Math.min(50, now - last || 16); last = now;
      if (!held) {
        if (Math.abs(vel) > .4) { a += vel * dt / 1000; vel *= Math.exp(-dt / 320); goal = Math.round(a / STEP) * STEP; pick((Math.round(a / STEP) % N + N) % N); }
        else { vel = 0; a += (goal - a) * (1 - Math.exp(-dt / 170)); if (Math.abs(goal - a) < .001) { a = goal; if (!over && !halted) t += dt; if (t >= HOLD) step(1); } }
      }
      draw(); arc.style.strokeDashoffset = 1 - Math.min(1, t / HOLD);
      if (inView) raf = requestAnimationFrame(tick);
    }
    function wake() { if (!raf && inView) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    function ang(e) { var r = dial.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); }
    dial.addEventListener('pointerdown', function (e) { if (e.button) return; held = true; moved = 0; vel = 0; p0 = ang(e); a0 = a; pt = e.timeStamp; });
    w.addEventListener('pointermove', function (e) {
      if (!held) return; var n = ang(e), dd = Math.atan2(Math.sin(n - p0), Math.cos(n - p0)), q = Math.max(1, e.timeStamp - pt); p0 = n; pt = e.timeStamp; moved += Math.abs(dd);
      a -= dd; vel = vel * .5 - dd / q * 500; if (moved > .06) { dial.classList.add('held'); pick((Math.round(a / STEP) % N + N) % N); }
    });
    function drop(e) { if (!held) return; held = false; dial.classList.remove('held'); if (e.timeStamp - pt > 90) vel = 0; vel = Math.max(-9, Math.min(9, vel)); if (moved > .06) goal = Math.round(a / STEP) * STEP; else { vel = 0; a = a0; } t = 0; wake(); }
    w.addEventListener('pointerup', drop); w.addEventListener('pointercancel', drop); dial.addEventListener('dragstart', function (e) { e.preventDefault(); });
    pins.forEach(function (c, i) {
      c.setAttribute('draggable', 'false');
      c.addEventListener('click', function (e) { if (moved > .06) e.preventDefault(); else if (i !== cur) { e.preventDefault(); turn(i); } });
      c.addEventListener('focus', function () { if (c.matches(':focus-visible')) { over = true; turn(i); } }); c.addEventListener('blur', function () { over = false; });
    });
    go.forEach(function (b, i) { b.addEventListener('click', function () { step(i ? 1 : -1); }); });
    if (mm('(hover:hover)')) { orb.querySelector('.ogrid').addEventListener('mouseenter', function () { over = true; }); orb.querySelector('.ogrid').addEventListener('mouseleave', function () { over = false; }); }
    stop.addEventListener('click', function () { halted = !halted; stop.classList.toggle('off', halted); stop.setAttribute('aria-label', halted ? 'Play the dial' : 'Pause the dial'); });
    w.addEventListener('resize', size); size(); pick(0);
    if (watcher) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) { orb.classList.add('seen'); wake(); } }, { threshold: .2 }).observe(dial);
    else { inView = true; orb.classList.add('seen'); wake(); }
  })();

  /* logo opening: once a visit, then out of the way */
  var intro = d.getElementById('intro');
  if (intro) {
    try { sessionStorage.setItem('tms-intro', '1'); } catch (e) {}
    setTimeout(function () { intro.classList.add('done'); }, 1300);
    intro.addEventListener('click', function () { intro.classList.add('done'); });
  }
})();

// Chat button: a tap opens a small choice of WhatsApp or Instagram. Without this script, the button is
// still a plain WhatsApp link.
(function (d, w) {
  var wa = d.querySelector('.wa'); if (!wa) return;
  var IG = 'https://www.instagram.com/trinity_mark__solutions_/';
  var igSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg>';
  var waSvg = wa.querySelector('svg') ? wa.querySelector('svg').outerHTML : '';
  var m = d.createElement('div');
  m.className = 'chat-menu'; m.id = 'chat-menu'; m.setAttribute('role', 'menu'); m.hidden = true;
  m.innerHTML = '<p class="chat-t">Chat with us</p>' +
    '<a class="chat-o chat-wa" role="menuitem" href="' + wa.href + '" target="_blank" rel="noopener">' + waSvg + '<span><b>WhatsApp</b><small>+255 769 842 911</small></span></a>' +
    '<a class="chat-o chat-ig" role="menuitem" href="' + IG + '" target="_blank" rel="noopener">' + igSvg + '<span><b>Instagram</b><small>@trinity_mark__solutions_</small></span></a>';
  d.body.appendChild(m);
  wa.setAttribute('aria-haspopup', 'menu'); wa.setAttribute('aria-controls', 'chat-menu'); wa.setAttribute('aria-expanded', 'false');
  wa.setAttribute('aria-label', 'Chat with Trinity Mark on WhatsApp or Instagram');
  function place() {
    var r = wa.getBoundingClientRect();
    m.style.right = Math.max(12, w.innerWidth - r.right) + 'px';
    m.style.bottom = Math.max(12, w.innerHeight - r.top + 10) + 'px';
  }
  function open(on) {
    m.hidden = !on; wa.setAttribute('aria-expanded', on ? 'true' : 'false'); wa.classList.toggle('is-open', on);
    if (on) { place(); var f = m.querySelector('a'); if (f) f.focus({ preventScroll: true }); }
  }
  wa.addEventListener('click', function (e) { e.preventDefault(); open(m.hidden); });
  d.addEventListener('click', function (e) { if (!m.hidden && !m.contains(e.target) && !wa.contains(e.target)) open(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !m.hidden) { open(false); wa.focus(); } });
  w.addEventListener('scroll', function () { if (!m.hidden) open(false); }, { passive: true });
  w.addEventListener('resize', function () { if (!m.hidden) place(); });
  m.addEventListener('click', function (e) { if (e.target.closest('a')) open(false); });
})(document, window);
