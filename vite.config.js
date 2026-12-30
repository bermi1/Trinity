import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { PEOPLE } from './src/card/people.js';
import { vcard } from './src/card/vcard.js';
import { readFileSync, existsSync } from 'fs';

// Each build has its own version. The app compares it with /version.json and reloads itself when a newer
// build is out, so no phone keeps running an old copy of the app after a release.
const APP_VERSION = process.env.CF_PAGES_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now());
const versionFile = {
  name: 'version-file',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }); }
};

// Digital business cards: one contact file per person (/card/<slug>.vcf), with the company mark as its picture.
const cardFiles = {
  name: 'card-files',
  generateBundle() {
    const pic = resolve(__dirname, 'public/card/photo.jpg');
    const photo = existsSync(pic) ? readFileSync(pic).toString('base64') : '';
    Object.entries(PEOPLE).forEach(([slug, p]) => this.emitFile({ type: 'asset', fileName: 'card/' + slug + '.vcf', source: vcard(slug, p, { photo }) }));
  }
};

// The main address (/) shows the public website; the office system lives at /office (office.html).
// Staff who still arrive at / are passed on with their link intact: anyone already signed in on this device, the installed app, older /?go= links in WhatsApp
// and notifications, password-reset links, and an office tab that reloads (it carries history.state.tm).
const GATE = `<script>(function(){try{var q=new URLSearchParams(location.search),h=location.hash,s=history.state,me={};try{me=JSON.parse(localStorage.getItem('tm360'))||{}}catch(e){}

if(me.auth===true||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true||['go','embed','code','token_hash','error_code'].some(function(k){return q.has(k)})||/access_token=|refresh_token=|error_code=|type=recovery/.test(h)||(s&&s.tm))location.replace('/office'+location.search+h)}catch(e){}})()</script>`;
const homePage = () => readFileSync(resolve(__dirname, 'public/website/index.html'), 'utf8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + GATE);
const websiteAtRoot = {
  name: 'website-at-root',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'index.html', source: homePage() }); },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!/^\/(\?|$)/.test(req.url)) return next();
      res.setHeader('Content-Type', 'text/html'); res.end(homePage());
    });
  }
};

export default defineConfig(({ command }) => ({
  plugins: [react(), versionFile, cardFiles, websiteAtRoot],
  define: { __APP_VERSION__: JSON.stringify(command === 'build' ? APP_VERSION : 'dev') },
  build: {
    rollupOptions: {
      // Two pages: the office system, and the public event registration page (with its own link-preview tags).
      input: { main: resolve(__dirname, 'office.html'), register: resolve(__dirname, 'register.html'), card: resolve(__dirname, 'card.html'), invite: resolve(__dirname, 'invite.html'), crdb: resolve(__dirname, 'crdb.html'), control: resolve(__dirname, 'control.html'), live: resolve(__dirname, 'live.html') },
      output: {
        // Libraries change rarely, so they get their own long-cached files.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (id.includes('node_modules/@supabase/')) return 'supabase';
        }
      }
    }
  },
  test: {
    environment: 'jsdom',
    // e2e/ holds the Playwright browser tests (npm run test:e2e).
    exclude: ['e2e/**', 'node_modules/**', 'dist/**', 'dist-e2e/**'],
    setupFiles: ['./src/test/setup.js']
  }
}));
