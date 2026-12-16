/* Trinity Mark Solutions — calm interactions. The pages work without this file. */
(function () {
  var d = document, root = d.documentElement, w = window;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  var nav = d.getElementById('nav'), btn = d.getElementById('menuBtn');
  if (btn && nav) btn.addEventListener('click', function () {
    var o = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', o ? 'true' : 'false');
    btn.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
  });
  function closeMenu() { if (nav && nav.classList.contains('open')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Open menu'); } }
  d.querySelectorAll('#links a').forEach(function (a) { a.addEventListener('click', closeMenu); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  function onScroll() { if (nav) nav.classList.toggle('solid', (w.scrollY || root.scrollTop) > 60); }
  w.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* Gentle fade-in, children of a group arrive in sequence */
  var rv = d.querySelectorAll('.rv');
  d.querySelectorAll('.services-grid, .team, .projects, .grid3').forEach(function (g) {
    g.querySelectorAll(':scope > .rv').forEach(function (el, i) { if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', (i % 3) * 0.1 + 's'); });
  });
  /* Scroll progress line */
  if (!reduce) {
    var bar = d.createElement('div'); bar.className = 'progress'; bar.setAttribute('aria-hidden', 'true'); d.body.appendChild(bar);
    var tick = false;
    w.addEventListener('scroll', function () {
      if (tick) return; tick = true;
      requestAnimationFrame(function () { var h = root.scrollHeight - w.innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? (w.scrollY / h) : 0) + ')'; tick = false; });
    }, { passive: true });
  }
  if ('IntersectionObserver' in w && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px 15% 0px', threshold: 0 });
    rv.forEach(function (el) { io.observe(el); });
    setTimeout(function () { rv.forEach(function (el) { el.classList.add('in'); }); }, 2500);
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* 3D mark intro: once per visit, short, skippable */
  var intro = d.getElementById('intro3d');
  if (intro) {
    var seen = false; try { seen = sessionStorage.getItem('tm-intro') === '1'; } catch (e) {}
    if (seen || reduce) intro.classList.add('skip');
    else {
      try { sessionStorage.setItem('tm-intro', '1'); } catch (e) {}
      var endIntro = function () { intro.classList.add('out'); };
      setTimeout(endIntro, 2300); intro.addEventListener('click', endIntro);
    }
  }

  /* Hero slideshow: slow crossfade */
  var slides = d.querySelectorAll('.slides img'), dots = d.querySelectorAll('.dots button'), cur = 0, timer;
  function show(i) {
    if (!slides.length) return;
    slides[cur].classList.remove('on'); if (dots[cur]) dots[cur].setAttribute('aria-current', 'false');
    cur = (i + slides.length) % slides.length;
    slides[cur].classList.add('on'); if (dots[cur]) dots[cur].setAttribute('aria-current', 'true');
    dots.forEach(function (b, k) { b.classList.toggle('done', k < cur); });
    var cap = d.getElementById('h3cap'), yr = d.getElementById('h3yr'), ix = d.getElementById('h3i');
    if (cap && slides[cur].dataset.cap) {
      cap.classList.add('swap');
      setTimeout(function () { cap.textContent = slides[cur].dataset.cap; if (yr) yr.textContent = slides[cur].dataset.yr || ''; cap.classList.remove('swap'); }, 300);
      if (ix) ix.textContent = String(cur + 1).padStart(2, '0');
    }
  }
  function play() { clearInterval(timer); if (!reduce) timer = setInterval(function () { show(cur + 1); }, 6500); }
  if (slides.length) { slides[0].classList.add('on'); play(); }
  dots.forEach(function (b, i) { b.addEventListener('click', function () { show(i); play(); }); });

  /* Portfolio filters (works for cards the CMS adds later too) */
  var curF = 'all';
  function filterCards() {
    d.querySelectorAll('.projects .proj').forEach(function (t) {
      t.classList.toggle('hide', !(curF === 'all' || (t.getAttribute('data-cat') || '').indexOf(curF) > -1));
    });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.filters button'); if (!b) return;
    curF = b.getAttribute('data-f');
    d.querySelectorAll('.filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    filterCards();
  });

  /* Lightbox */
  var lb = d.getElementById('lb');
  if (lb) {
    var li = lb.querySelector('img'), lt = lb.querySelector('b'), ls = lb.querySelector('figcaption span');
    d.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('button.proj[data-src]'); if (!t) return;
      (function () {
        li.src = t.getAttribute('data-src'); li.alt = t.getAttribute('data-title') || '';
        lt.textContent = t.getAttribute('data-title') || ''; ls.textContent = t.getAttribute('data-meta') || '';
        opener = t; d.body.style.overflow = 'hidden';
        lb.classList.add('open'); lb.querySelector('button').focus();
      })();
    });
    var opener = null;
    var close = function () { if (!lb.classList.contains('open')) return; lb.classList.remove('open'); d.body.style.overflow = ''; if (opener) opener.focus(); };
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'BUTTON') close(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* Brief form: opens WhatsApp with the brief filled in */
  var form = d.getElementById('briefForm');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var g = function (n) { var el = form.elements[n]; return el ? el.value.trim() : ''; };
    var msg = 'Hello Trinity Mark, I would like to plan an event.\nName: ' + g('name') + '\nCompany: ' + g('company') +
      '\nEmail: ' + g('email') + '\nPhone: ' + g('phone') + '\nService: ' + g('service') + '\nDate: ' + g('date') + '\nGuests: ' + g('guests') + '\nDetails: ' + g('details');
    var mail = d.getElementById('mailLink');
    if (mail) mail.href = 'mailto:info@trinitymark.co.tz?subject=' + encodeURIComponent('Event brief from ' + (g('company') || g('name'))) + '&body=' + encodeURIComponent(msg);
    w.open('https://wa.me/255769842911?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });
})();
