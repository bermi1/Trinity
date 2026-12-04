import './card.css';
import { PEOPLE, COMPANY, cardUrl } from './people.js';
import { vcard } from './vcard.js';

// The digital business card page: /card/<slug>. Opened by tapping the NFC card or from the saved contact.
// Plain HTML (no framework) so it opens fast on a weak connection; after the first visit it also opens offline.
const slug = (location.pathname.match(/\/card\/([a-z0-9-]+)/i) || [])[1] || new URLSearchParams(location.search).get('p') || 'thadeo';
const p = PEOPLE[slug.toLowerCase()];
const C = COMPANY;
const root = document.getElementById('card');
const h = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const I = {
  save: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'
};
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

if (!p) {
  root.innerHTML = `<section class="dc-hero"><img class="dc-logo" src="/card/logo-on-dark.svg" alt="Trinity Mark Solutions"></section><section class="dc-sheet"><p class="dc-lead">This card was not found.</p><a class="dc-btn" href="${C.web}">Visit ${h(C.webLabel)}</a></section>`;
} else {
  document.title = p.name + ' · ' + C.name;
  const vcfUrl = '/card/' + slug + '.vcf';
  root.innerHTML = `
  <section class="dc-hero">
    <img class="dc-logo" src="/card/logo-on-dark.svg" alt="Trinity Mark Solutions" width="180" height="127">
    <p class="dc-tag">${h(C.tagline)}</p>
    <p class="dc-motto">${h(C.motto)}</p>
    <h1>${h(p.name)}</h1>
    <p class="dc-title">${h(p.title)}</p>
    <a class="dc-save" href="${vcfUrl}" download="${h(p.name)}.vcf" id="save">${ic('save', 22)}<span>Save contact</span></a>
    <nav class="dc-quick" aria-label="Contact ${h(p.first)}">
      <a href="tel:${p.phone}">${ic('call')}<span>Call</span></a>
      <a href="https://wa.me/${p.whatsapp}">${ic('chat')}<span>WhatsApp</span></a>
      <a href="mailto:${p.email}">${ic('mail')}<span>Email</span></a>
      <a href="${C.map}">${ic('pin')}<span>Map</span></a>
    </nav>
  </section>
  <section class="dc-sheet">
    <ul class="dc-list" aria-label="Contact details">
      <li><a href="tel:${p.phone}">${ic('call', 18)}<span><small>Mobile</small>${h(p.phoneLabel)}</span></a></li>
      <li><a href="mailto:${p.email}">${ic('mail', 18)}<span><small>Email</small>${h(p.email)}</span></a></li>
      <li><a href="mailto:${C.email}">${ic('mail', 18)}<span><small>Company email</small>${h(C.email)}</span></a></li>
      <li><a href="${C.map}">${ic('pin', 18)}<span><small>Office</small>${h(C.street)} ${h(C.city)}, ${h(C.country)}</span></a></li>
      <li><a href="${C.web}">${ic('web', 18)}<span><small>Website</small>${h(C.webLabel)}</span></a></li>
    </ul>

    <h2>About ${h(C.name)}</h2>
    <p class="dc-tag2">${h(C.kind)}</p>
    <p class="dc-lead">${h(C.about)}</p>
    <div class="dc-services">${C.services.map(([t, d]) => `<div><b>${h(t)}</b><span>${h(d)}</span></div>`).join('')}</div>

    <button type="button" class="dc-share" id="share">${ic('share', 18)}<span>Share this card</span></button>
    <footer class="dc-foot"><img src="/card/mark.svg" alt="" width="22" height="27"><span>${h(C.legal)} · ${h(C.city)}</span></footer>
  </section>`;

  // Saving: online, the .vcf file opens the phone's "add contact" screen directly. Offline (page opened from
  // the phone's saved copy) the contact is built here on the phone instead.
  document.getElementById('save').addEventListener('click', e => {
    if (navigator.onLine !== false) return;
    e.preventDefault();
    const blob = new Blob([vcard(slug, p)], { type: 'text/vcard' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = p.name + '.vcf'; document.body.appendChild(a); a.click(); a.remove();
  });
  // Tapped from the NFC card (?save): go straight to the phone's "add contact" screen, like scanning the QR.
  // The card page stays behind it. Once per visit, so Back does not open it again.
  if (new URLSearchParams(location.search).has('save') && !sessionStorage.getItem('saved-' + slug)) {
    try { sessionStorage.setItem('saved-' + slug, '1'); } catch (x) { /* private mode */ }
    history.replaceState(null, '', location.pathname);
    setTimeout(() => { if (navigator.onLine === false) document.getElementById('save').click(); else location.href = vcfUrl; }, 250);
  }
  document.getElementById('share').addEventListener('click', async () => {
    const data = { title: p.name + ' · ' + C.name, text: p.name + ', ' + p.title + ' · ' + C.name, url: cardUrl(slug) };
    try { if (navigator.share) { await navigator.share(data); return; } } catch (x) { return; }
    try { await navigator.clipboard.writeText(data.url); document.getElementById('share').lastChild.textContent = 'Link copied'; } catch (x) { location.href = 'mailto:?subject=' + encodeURIComponent(data.title) + '&body=' + encodeURIComponent(data.url); }
  });
}

// After the first visit the card opens without internet (the app's service worker keeps a copy).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  // Once the service worker looks after this page, fetch the page, its files and the contact through it, so
  // the next tap or scan works with no internet at all.
  const keep = () => {
    if (navigator.onLine === false) return;
    const files = [location.pathname, '/card/front-bg.svg', ...(p ? ['/card/' + slug + '.vcf'] : []),
      ...[...document.querySelectorAll('script[src], link[rel=modulepreload][href], link[rel=stylesheet][href], img[src]')].map(e => e.src || e.href)];
    files.filter(u => new URL(u, location.href).origin === location.origin).forEach(u => fetch(u).catch(() => {}));
  };
  if (navigator.serviceWorker.controller) setTimeout(keep, 1500);
  else navigator.serviceWorker.addEventListener('controllerchange', keep, { once: true });
}
