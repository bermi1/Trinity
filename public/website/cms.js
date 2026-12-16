/* Trinity Mark website CMS: fills the page from the content saved in Trinity Mark 360.
   Every page already holds its own text and photos, so the site works the same if this file or the database is unavailable. */
(function () {
  var cfg = window.TMS_CMS || {}, d = document;
  if (!cfg.url || !cfg.key || !window.fetch) return;
  var H = { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key };

  function get(o, path) { return path.split('.').reduce(function (a, k) { return a && a[k] != null ? a[k] : undefined; }, o); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function img(src) {
    if (!src) return '';
    if (/^https:\/\//.test(src) || /^assets\//.test(src)) return src;
    return cfg.url + '/storage/v1/object/public/site-media/' + encodeURIComponent(src).replace(/%2F/g, '/');
  }
  function card(p, i, mode) {
    var src = esc(img(p.image)), t = esc(p.title), meta = esc((p.tag || '') + (p.year ? ' · ' + p.year : ''));
    var inner = '<figure><img src="' + src + '" alt="' + t + '" loading="lazy"></figure><span class="meta">' + meta + '</span><b class="t">' + t + '</b><span class="dsc">' + esc(p.text) + '</span>';
    var dl = 'style="--d:' + ((i % 3) * 0.08) + 's"';
    if (mode === 'home') return '<a class="proj rv in" href="experiences.html" ' + dl + '>' + inner + '<span class="more">View project</span></a>';
    return '<button type="button" class="proj rv in" data-cat="' + esc(p.category || '') + '" data-src="' + src + '" data-title="' + t + '" data-meta="' + esc((p.place || '') + (p.year ? ' · ' + p.year : '')) + '" ' + dl + '>' + inner + '<span class="more">View photo</span></button>';
  }

  function apply(c) {
    d.querySelectorAll('[data-cms]').forEach(function (el) {
      var v = get(c, el.getAttribute('data-cms'));
      if (typeof v === 'string' && v.trim()) el.textContent = v;
    });
    var ps = (c.projects || []).filter(function (p) { return p && p.title && p.image && p.hidden !== true; });
    if (ps.length) d.querySelectorAll('[data-cms-list="projects"]').forEach(function (box) {
      var mode = box.getAttribute('data-mode');
      var list = mode === 'home' ? ps.filter(function (p) { return p.featured; }).concat(ps.filter(function (p) { return !p.featured; })).slice(0, 3) : ps;
      box.innerHTML = list.map(function (p, i) { return card(p, i, mode); }).join('');
    });
    var hero = c.hero && c.hero.photos;
    if (hero && hero.length) {
      var slides = d.querySelectorAll('.slides img');
      hero.slice(0, slides.length).forEach(function (s, i) { if (s) slides[i].src = img(s); });
    }
  }

  fetch(cfg.url + '/rest/v1/site_content?key=eq.site&select=content', { headers: H })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) { if (rows[0] && rows[0].content) apply(rows[0].content); })
    .catch(function () {});

  /* Brief form: also lands in Trinity Mark 360 as a website enquiry. */
  var form = d.getElementById('briefForm');
  if (form) form.addEventListener('submit', function () {
    var g = function (n) { var el = form.elements[n]; return el ? el.value.trim() : ''; };
    var msg = g('details'); if (g('guests')) msg += '\nGuests: ' + g('guests');
    if (msg.length < 10) msg = (msg + ' (sent from the website brief form)').trim();
    var row = { name: g('name') || 'Website visitor', company: g('company'), email: g('email'), phone: g('phone'), service: g('service'), event_date: g('date'), message: msg };
    if (!row.email || row.name.length < 2) return;
    fetch(cfg.url + '/rest/v1/enquiries', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, H), body: JSON.stringify(row), keepalive: true }).catch(function () {});
  });
})();
