/* Trinity Mark — 3D extruded logo mark. Finds every [data-logo3d] and builds it (skips elements that already have children). */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var VB = '130 110 192 212';
  var P1 = 'M153 130 V186 Q153 214 182 214 H274 Q304 214 284 240 L214 298 Q205 306 196 298 L168 248';
  var P2 = 'M201 158 H266';
  var LAYERS = 16;
  var uid = 0;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function div(cls, parent) { var d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; }
  function svg(cls, i, parent) {
    var s = el('svg', { viewBox: VB, 'class': 'l3-layer ' + cls, 'aria-hidden': 'true', focusable: 'false' }, parent);
    s.style.setProperty('--i', i);
    s.style.setProperty('--z', (LAYERS / 2 - i).toFixed(2));
    s.style.setProperty('--zf', LAYERS / 2);
    return s;
  }
  function paths(s, stroke, extra) {
    var a = el('path', { d: P1, pathLength: 1 }, s), b = el('path', { d: P2, pathLength: 1, 'class': 'l3-bar' }, s);
    if (stroke) { a.setAttribute('stroke', stroke); b.setAttribute('stroke', stroke); }
    if (extra) { a.setAttribute('opacity', extra); b.setAttribute('opacity', extra); }
  }

  function build(host) {
    if (host.children.length) return;
    var id = 'l3g' + (++uid);
    host.setAttribute('role', host.getAttribute('role') || 'img');
    if (!host.hasAttribute('aria-label')) host.setAttribute('aria-label', 'Trinity Mark Solutions');

    var scene = div('l3-scene', host);
    var shadow = div('l3-shadow', scene); div('l3-glow', shadow);
    var tilt = div('l3-tilt', scene), sway = div('l3-sway', tilt), bob = div('l3-bob', sway), stack = div('l3-stack', bob);

    // depth layers, back to front
    for (var i = LAYERS; i >= 1; i--) {
      var d = svg('l3-depth' + (i <= 2 ? ' l3-rim' : ''), i, stack);
      d.style.setProperty('--t', Math.pow((i - 1) / (LAYERS - 1), 0.8).toFixed(3));
      paths(d);
    }
    // front face: gold gradient + moving specular sheen
    var face = svg('l3-face', 0, stack);
    var defs = el('defs', {}, face);
    var g = el('linearGradient', { id: id + 'f', gradientUnits: 'userSpaceOnUse', x1: 140, y1: 120, x2: 310, y2: 310 }, defs);
    [['0', '#EEDDAE'], ['.32', '#C4AB6E'], ['.68', '#AC9358'], ['1', '#7E6838']].forEach(function (s) {
      el('stop', { offset: s[0], 'stop-color': s[1] }, g);
    });
    var sh = el('linearGradient', { id: id + 's', gradientUnits: 'userSpaceOnUse', x1: 130, y1: 110, x2: 250, y2: 230 }, defs);
    [['0', 0], ['.42', 0], ['.5', .85], ['.58', 0], ['1', 0]].forEach(function (s) {
      el('stop', { offset: s[0], 'stop-color': '#FFF6DC', 'stop-opacity': s[1] }, sh);
    });
    if (!reduce) el('animateTransform', { attributeName: 'gradientTransform', type: 'translate', values: '-200 -200;220 220;220 220',
      keyTimes: '0;.38;1', calcMode: 'spline', keySplines: '.45 0 .25 1;0 0 1 1', dur: '7s', begin: '1.6s', repeatCount: 'indefinite' }, sh);
    paths(face, 'url(#' + id + 'f)');
    var shine = el('g', { 'class': 'l3-sheen' }, face);
    paths(shine, 'url(#' + id + 's)');
    shine.querySelectorAll('path').forEach(function (p) { p.setAttribute('stroke-width', '14'); });

    if (reduce) { host.classList.add('is-static', 'is-visible'); return; }

    // entrance + off-screen pause
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        host.classList.toggle('is-visible', e.isIntersecting);
        if (e.isIntersecting) { host.classList.add('is-in'); face.unpauseAnimations && face.unpauseAnimations(); }
        else if (face.pauseAnimations) face.pauseAnimations();
      });
    }, { threshold: 0.2 });
    io.observe(host);

    // pointer tilt (lerped)
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    function tick() {
      cx += (tx - cx) * 0.085; cy += (ty - cy) * 0.085;
      tilt.style.transform = 'rotateX(' + cy.toFixed(3) + 'deg) rotateY(' + cx.toFixed(3) + 'deg)';
      shadow.style.transform = 'translateX(' + (-cx * 0.35).toFixed(2) + '%) scaleX(' + (1 + Math.abs(cx) / 120).toFixed(3) + ')';
      raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.02) ? requestAnimationFrame(tick) : 0;
    }
    function go() { if (!raf) raf = requestAnimationFrame(tick); }
    host.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = host.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 30;
      ty = -((e.clientY - r.top) / r.height - 0.5) * 20;
      go();
    });
    host.addEventListener('pointerleave', function () { tx = 0; ty = 0; go(); });
  }

  function init() { document.querySelectorAll('[data-logo3d]').forEach(build); }
  window.Logo3D = { init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
