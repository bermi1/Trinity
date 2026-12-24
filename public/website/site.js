/* Trinity Mark Solutions — site behaviour. Small, no libraries. */
(function () {
  var d = document, w = window;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* nav: solid on scroll, mobile menu */
  var nav = d.getElementById('nav'), menu = d.getElementById('menu');
  function onScroll() { nav.classList.toggle('solid', w.scrollY > 40 || !d.querySelector('.hero, .case-hero')); }
  onScroll(); w.addEventListener('scroll', onScroll, { passive: true });
  if (menu) menu.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });

  /* reveal on scroll */
  var rv = d.querySelectorAll('.rv');
  if ('IntersectionObserver' in w && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* hero reel: pause button, and no autoplay when motion is reduced */
  var reel = d.querySelector('.reel'), btn = d.getElementById('reelBtn');
  if (reel) {
    /* load the reel only after the page is ready, and skip it on data-saver or reduced motion */
    var save = navigator.connection && navigator.connection.saveData;
    function startReel() { if (reduce || save || reel.src) return; reel.src = reel.dataset.src; var p = reel.play(); if (p && p.catch) p.catch(function () {}); }
    if (d.readyState === 'complete') setTimeout(startReel, 300); else w.addEventListener('load', function () { setTimeout(startReel, 300); });
    function sync() { var p = reel.paused; btn.setAttribute('aria-pressed', p); btn.setAttribute('aria-label', p ? 'Play the video' : 'Pause the video'); }
    if (btn) { btn.addEventListener('click', function () { reel.paused ? reel.play() : reel.pause(); sync(); }); reel.addEventListener('play', sync); reel.addEventListener('pause', sync); sync(); }
  }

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
  if (f) f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var via = (ev.submitter && ev.submitter.value) || 'wa', v = function (n) { return (f.elements[n].value || '').trim(); };
    var lines = ['Hello Trinity Mark,', '', 'Name: ' + v('name'), v('org') ? 'Organisation: ' + v('org') : '', 'Contact: ' + v('reach'),
      v('date') ? 'Event date: ' + v('date') : '', 'Need: ' + v('need'), '', v('msg')].filter(function (x, i, a) { return x !== '' || a[i - 1] !== ''; });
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
  var wa = document.querySelector('.wa'), c = document.querySelector('.cta');
  if (!wa || !c || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (es) { wa.classList.toggle('away', es[0].isIntersecting); }).observe(c);
})();
