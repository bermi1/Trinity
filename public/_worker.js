// Cloudflare Pages: sends each address to its page (the same rules as the rewrites in vercel.json) and serves
// the videos in parts, which iPhones need. Files listed in _routes.json never reach this code.
const PAGES = [
  [/^\/(bmc26|i)\/[a-zA-Z0-9]+$/, '/invite'],
  [/^\/crdb-bmc-2026\/(control|scan|recheck)$/, '/control'],
  [/^\/crdb-bmc-2026\/live$/, '/live'],
  [/^\/(crdb-bmc-2026|crdb|crdb\/.*)$/, '/crdb'],
  [/^\/tms\/events(\/.*)?$/, '/control'],
  [/^\/register$/, '/register'],
  [/^\/card\/[a-zA-Z0-9-]+$/, '/card']
];

export function pageFor(path) {
  if (path === '/' || path.startsWith('/assets/')) return null;
  if (path.startsWith('/website')) return /\.[^/]*$/.test(path) || path.endsWith('/') ? null : path + '/';
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (/^\/(register|card|invite|crdb|control|live|office)\.html$/.test(p)) return p.replace('.html', '');
  for (const [rule, page] of PAGES) if (rule.test(p)) return page;
  return p.includes('.') ? null : '/office';
}

export function range(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return from > to || from >= size ? 'bad' : [from, to];
}

async function video(request, env, url) {
  const file = await env.ASSETS.fetch(new URL(url.pathname, url));
  if (!file.ok || !/^video\//.test(file.headers.get('content-type') || '')) return file;
  const headers = new Headers(file.headers);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', 'public, max-age=2592000');
  if (!request.headers.get('range')) return new Response(file.body, { headers });
  const body = await file.arrayBuffer(), r = range(request.headers.get('range'), body.byteLength);
  if (!r) return new Response(body, { headers });
  if (r === 'bad') return new Response(null, { status: 416, headers: { 'content-range': 'bytes */' + body.byteLength } });
  headers.set('content-range', `bytes ${r[0]}-${r[1]}/${body.byteLength}`);
  headers.set('content-length', String(r[1] - r[0] + 1));
  return new Response(body.slice(r[0], r[1] + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('.mp4')) return video(request, env, url);
    const page = pageFor(url.pathname);
    return env.ASSETS.fetch(page ? new Request(new URL(page, url), request) : request);
  }
};
