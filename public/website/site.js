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
    menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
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
    }, { rootMargin: '0px 0px -9% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* silent clips: load and play only on screen; stills stay on data saver or reduced motion */
  var save = navigator.connection && navigator.connection.saveData, still = reduce || save, paused = false, clips = all('video.clip');
  function poster(v) { var p = small ? v.dataset.posterM : v.dataset.poster; if (p && v.getAttribute('poster') !== p) v.poster = p; }
  function run(v) {
    var scene = v.closest('.mk');
    if (still || paused || !v.seen || (scene && scene.closest('.live') && !scene.classList.contains('on') && !(cur < 0 && scene === sc[0]))) { v.pause(); return; }
    if (!v.getAttribute('src')) v.src = small && v.dataset.srcM ? v.dataset.srcM : v.dataset.src;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  clips.forEach(function (v) { v.muted = true; v.addEventListener('playing', function () { v.classList.add('playing'); }); });
  if (watcher) {
    var po = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { poster(e.target); po.unobserve(e.target); } }); }, { rootMargin: '700px 0px' });
    clips.forEach(function (v) { po.observe(v); });
    var watch = function () {
      var vo = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.seen = e.isIntersecting; run(e.target); }); }, { rootMargin: '60px 0px' });
      if (!still) clips.forEach(function (v) { vo.observe(v); });
    };
    if (d.readyState === 'complete') watch(); else w.addEventListener('load', watch);
  } else clips.forEach(poster);
  all('.motion').forEach(function (b) {
    if (still) { b.hidden = true; return; }
    b.addEventListener('click', function () {
      paused = !paused; clips.forEach(run); b.setAttribute('aria-pressed', paused);
      b.setAttribute('aria-label', paused ? 'Play the moving pictures' : 'Pause the moving pictures');
    });
  });

  /* the sentence that darkens word by word */
  var fill = d.querySelector('[data-fill]'), bits = [];
  if (fill && !reduce) {
    var t = fill.textContent.trim(); fill.textContent = '';
    t.split(/\s+/).forEach(function (x) { var s = d.createElement('span'); s.textContent = x; s.className = 'off'; fill.appendChild(s); fill.appendChild(d.createTextNode(' ')); bits.push(s); });
  }

  /* measure, cut, build: one scene at a time */
  var make = d.getElementById('make'), sc = [], bars = [], cur = -1;
  if (make && !reduce) { make.classList.add('live'); sc = all('.mk', make); bars = all('.mbar b', make); }

  /* everything tied to scrolling runs once a frame */
  var grow = reduce ? null : d.querySelector('[data-grow]'), home = !reduce && d.querySelector('.home .hero');
  var pars = reduce ? [] : all('.par'), tick = false;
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
      var r = make.getBoundingClientRect(), p = Math.min(.9999, Math.max(0, -r.top / (r.height - h))) * sc.length, i = r.top > h * .55 ? -1 : Math.floor(p);
      bars.forEach(function (b, k) { b.style.setProperty('--f', Math.min(1, Math.max(0, p - k))); });
      if (i !== cur) { cur = i; sc.forEach(function (s, k) { s.classList.toggle('on', k === i); }); clips.forEach(function (v) { if (make.contains(v)) run(v); }); }
    }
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

  /* project film: plays right here, with sound, after a tap */
  all('[data-film]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = d.createElement('video');
      v.className = 'full'; v.controls = true; v.playsInline = true; v.poster = b.dataset.poster; v.src = b.dataset.film; v.setAttribute('aria-label', b.dataset.title);
      var old = b.querySelector('video'); if (old) { old.pause(); clips.splice(clips.indexOf(old), 1); }
      b.replaceWith(v); v.focus();
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  });

  /* contact form: opens WhatsApp or email with the brief filled in */
  var f = d.getElementById('brief');
  if (f) {
    var need = /[?&]need=([a-z]+)/.exec(w.location.search), opt = need && f.querySelector('option[data-id="' + need[1] + '"]');
    if (opt) opt.selected = true;
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var via = (ev.submitter && ev.submitter.value) || 'wa', v = function (n) { return (f.elements[n].value || '').trim(); };
      var row = function (l, n) { return v(n) ? l + ': ' + v(n) : ''; };
      var lines = ['Hello Trinity Mark,', '', row('Name', 'name'), row('Organisation', 'org'), row('Contact', 'reach'), row('Event date', 'date'), row('Venue or city', 'place'),
        row('Guests', 'guests'), row('Need', 'need'), row('Budget', 'budget'), '', v('msg')].filter(function (x, i) { return x !== '' || i === 1 || i === 10; });
      var text = encodeURIComponent(lines.join('\n'));
      w.location.href = via === 'email'
        ? 'mailto:' + f.dataset.email + '?subject=' + encodeURIComponent('Event brief from ' + v('name')) + '&body=' + text
        : 'https://wa.me/' + f.dataset.wa + '?text=' + text;
    });
  }

  /* the WhatsApp button steps aside where the page shows its own, and at the footer */
  var wa = d.querySelector('.wa'), own = all('section.cta, .hero .btns, .form .btns, .foot'), on = [];
  if (wa && own.length && watcher) {
    var wo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var i = on.indexOf(e.target); if (e.isIntersecting && i < 0) on.push(e.target); if (!e.isIntersecting && i > -1) on.splice(i, 1); });
      wa.classList.toggle('away', on.length > 0);
    });
    own.forEach(function (x) { if (!x.closest('.nav')) wo.observe(x); });
  }

  /* logo opening: once a visit, then out of the way */
  var intro = d.getElementById('intro');
  if (intro) {
    try { sessionStorage.setItem('tms-intro', '1'); } catch (e) {}
    setTimeout(function () { intro.classList.add('done'); }, 2700);
    intro.addEventListener('click', function () { intro.classList.add('done'); });
  }
})();
