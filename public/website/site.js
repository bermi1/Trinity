/* Trinity Mark Solutions — site behaviour. Small, no libraries. */
(function () {
  var d = document, w = window;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* nav: solid on scroll, mobile menu */
  var nav = d.getElementById('nav'), menu = d.getElementById('menu');
  function onScroll() { nav.classList.toggle('solid', w.scrollY > 40 || !d.querySelector('.hero, .case-hero')); }
  onScroll(); w.addEventListener('scroll', onScroll, { passive: true });
  if (menu) menu.addEventListener('click', function () {
    setMenu(!nav.classList.contains('open'));
  });
  function setMenu(open) {
    nav.classList.toggle('open', open); d.documentElement.classList.toggle('locked', open);
    menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
  d.addEventListener('click', function (e) { if (nav.classList.contains('open') && !nav.contains(e.target)) setMenu(false); });
  w.addEventListener('resize', function () { if (w.innerWidth > 860 && nav.classList.contains('open')) setMenu(false); });

  /* reveal on scroll */
  var rv = d.querySelectorAll('.rv');
  if ('IntersectionObserver' in w && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* silent clips: load and play only while on screen; posters stay on data saver or reduced motion */
  var save = navigator.connection && navigator.connection.saveData, still = reduce || save, paused = false;
  var clips = [].slice.call(d.querySelectorAll('video.clip')), small = w.matchMedia && w.matchMedia('(max-width: 700px)').matches;
  function poster(v) { var p = small ? v.dataset.posterM : v.dataset.poster; if (v.getAttribute('poster') !== p) v.poster = p; }
  clips.forEach(function (v) { v.muted = true; });
  if ('IntersectionObserver' in w) {
    var po = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { poster(e.target); po.unobserve(e.target); } }); }, { rootMargin: '700px 0px' });
    clips.forEach(function (v) { po.observe(v); });
  } else clips.forEach(poster);
  function run(v) {
    if (still || paused || !v.seen || v.closest('.mk') && v.closest('.live') && !v.closest('.on')) { v.pause(); return; }
    if (!v.getAttribute('src')) v.src = small && v.dataset.srcM ? v.dataset.srcM : v.dataset.src;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  if (!still && 'IntersectionObserver' in w) {
    var watch = function () {
      var vo = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.seen = e.isIntersecting; run(e.target); }); }, { rootMargin: '80px 0px' });
      clips.forEach(function (v) { vo.observe(v); });
    };
    if (d.readyState === 'complete') watch(); else w.addEventListener('load', watch);
  }
  d.querySelectorAll('.motion').forEach(function (b) {
    if (still) { b.hidden = true; return; }
    b.addEventListener('click', function () {
      paused = !paused; clips.forEach(run);
      b.setAttribute('aria-pressed', paused);
      if (b.classList.contains('mtext')) b.firstElementChild.textContent = paused ? 'Play the videos' : 'Pause the videos';
      else b.setAttribute('aria-label', paused ? 'Play the moving pictures' : 'Pause the moving pictures');
    });
  });

  /* measure, cut, build: one scene at a time as the page scrolls */
  var make = d.getElementById('make');
  if (make && !reduce) {
    make.classList.add('live');
    var sc = [].slice.call(make.querySelectorAll('.mk')), bars = make.querySelectorAll('.mbar b'), cur = -1, tick = false;
    var step = function () {
      tick = false;
      var r = make.getBoundingClientRect(), p = Math.min(.9999, Math.max(0, -r.top / (r.height - w.innerHeight))) * sc.length, i = Math.floor(p);
      bars.forEach(function (b, k) { b.style.setProperty('--f', Math.min(1, Math.max(0, p - k))); });
      if (r.top > w.innerHeight * .55) i = -1;
      if (i !== cur) { cur = i; sc.forEach(function (s, k) { s.classList.toggle('on', k === Math.max(0, i) && i >= 0); }); clips.forEach(function (v) { if (make.contains(v)) run(v); }); }
    };
    w.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(step); } }, { passive: true });
    w.addEventListener('resize', step); step();
  }

  /* event films: open in a player, with sound, only when tapped */
  var box;
  d.querySelectorAll('[data-film]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!box) {
        box = d.createElement('dialog'); box.className = 'filmbox';
        box.innerHTML = '<div class="fbar"><span></span><button type="button">Close</button></div><video controls playsinline></video>';
        d.body.appendChild(box);
        box.querySelector('button').addEventListener('click', function () { box.close(); });
        box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
        box.addEventListener('close', function () { var v = box.querySelector('video'); v.pause(); v.removeAttribute('src'); v.load(); d.documentElement.style.overflow = ''; });
      }
      var v = box.querySelector('video');
      box.setAttribute('aria-label', b.dataset.title); box.querySelector('span').textContent = b.dataset.title;
      v.poster = b.dataset.poster; v.src = b.dataset.film;
      if (box.showModal) box.showModal(); else { w.location.href = b.dataset.film; return; }
      d.documentElement.style.overflow = 'hidden';
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  });

  /* work page: show projects by type */
  d.querySelectorAll('[data-filter]').forEach(function (box) {
    var chips = box.querySelectorAll('.chips button'), tiles = box.querySelectorAll('.tile'), out = box.querySelector('.count');
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        var c = b.dataset.cat, n = 0;
        tiles.forEach(function (t) { var on = !c || t.dataset.cat.split(' ').indexOf(c) > -1; t.hidden = !on; if (on) { n++; t.classList.add('in'); } });
        chips.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        out.textContent = c ? 'Showing ' + n + (n === 1 ? ' project' : ' projects') + ' in ' + b.textContent : 'Showing all ' + n + ' projects';
      });
    });
  });

  /* film strip arrows */
  var strip = d.getElementById('strip');
  d.querySelectorAll('.sbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      var card = strip.querySelector('.frame'); var step = card ? card.getBoundingClientRect().width + 18 : 320;
      strip.scrollBy({ left: step * +b.dataset.dir, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* contact form: opens WhatsApp or email with the brief filled in */
  var f = d.getElementById('brief');
  if (f) {
    var need = /[?&]need=([a-z]+)/.exec(w.location.search), opt = need && f.querySelector('option[data-id="' + need[1] + '"]');
    if (opt) opt.selected = true;
  }
  if (f) f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var via = (ev.submitter && ev.submitter.value) || 'wa', v = function (n) { return (f.elements[n].value || '').trim(); };
    var lines = ['Hello Trinity Mark,', '', 'Name: ' + v('name'), v('org') ? 'Organisation: ' + v('org') : '', 'Contact: ' + v('reach'),
      v('date') ? 'Event date: ' + v('date') : '', v('place') ? 'Venue or city: ' + v('place') : '', v('guests') ? 'Guests: ' + v('guests') : '', 'Need: ' + v('need'), v('budget') ? 'Budget: ' + v('budget') : '', '', v('msg')].filter(function (x, i, a) { return x !== '' || a[i - 1] !== ''; });
    var text = encodeURIComponent(lines.join('\n'));
    w.location.href = via === 'email'
      ? 'mailto:' + f.dataset.email + '?subject=' + encodeURIComponent('Event brief from ' + v('name')) + '&body=' + text
      : 'https://wa.me/' + f.dataset.wa + '?text=' + text;
  });
})();

// Instagram films: load the player only when someone taps play.
document.querySelectorAll('.film-play').forEach(function (b) {
  b.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.instagram.com/reel/' + b.dataset.reel + '/embed/';
    f.title = b.getAttribute('aria-label').replace('Play the ', '');
    f.allow = 'autoplay; encrypted-media; fullscreen';
    f.setAttribute('allowfullscreen', '');
    b.replaceWith(f);
  });
});

// Work slider: arrows, progress bar, keyboard.
document.querySelectorAll('[data-slider]').forEach(function (s) {
  var t = s.querySelector('.track'), bar = s.querySelector('.sbar i'),
      prev = s.querySelector('.prev'), next = s.querySelector('.next');
  function step() { var c = t.firstElementChild; return c ? c.getBoundingClientRect().width + 20 : t.clientWidth; }
  function upd() {
    var max = t.scrollWidth - t.clientWidth, p = max > 0 ? t.scrollLeft / max : 1,
        w = Math.max(.12, t.clientWidth / t.scrollWidth);
    bar.style.width = (w * 100) + '%';
    bar.style.transform = 'translateX(' + (p * (1 / w - 1) * 100) + '%)';
    prev.disabled = t.scrollLeft < 4; next.disabled = t.scrollLeft > max - 4;
  }
  prev.addEventListener('click', function () { t.scrollBy({ left: -step(), behavior: 'smooth' }); });
  next.addEventListener('click', function () { t.scrollBy({ left: step(), behavior: 'smooth' }); });
  t.addEventListener('scroll', upd, { passive: true });
  window.addEventListener('resize', upd);
  upd();
});

// Logo intro: remember it for this visit, and get it out of the way once played.
(function () {
  var i = document.getElementById('intro');
  if (!i) return;
  try { sessionStorage.setItem('tms-intro', '1'); } catch (e) {}
  setTimeout(function () { i.classList.add('done'); }, 3000);
  i.addEventListener('click', function () { i.classList.add('done'); });
})();

// Hide the floating WhatsApp button while the page's own contact band is on screen.
(function () {
  // it also stays away while the opening screen shows its own WhatsApp button
  var wa = document.querySelector('.wa'), c = document.querySelectorAll('section.cta, .vhero .btns, .svc-hero .btns, .lost .btns'), on = [];
  if (!wa || !c.length || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { var i = on.indexOf(e.target); if (e.isIntersecting && i < 0) on.push(e.target); if (!e.isIntersecting && i > -1) on.splice(i, 1); });
    wa.classList.toggle('away', on.length > 0);
  });
  c.forEach(function (x) { io.observe(x); });
})();
