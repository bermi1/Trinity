import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { PEOPLE } from './src/card/people.js';
import { vcard } from './src/card/vcard.js';
import { readFileSync, existsSync } from 'fs';

// Each build has its own version. The app compares it with /version.json and reloads itself when a newer
// build is out, so no phone keeps running an old copy of the app after a release.
const APP_VERSION = process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now());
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

export default defineConfig(({ command }) => ({
  plugins: [react(), versionFile, cardFiles],
  define: { __APP_VERSION__: JSON.stringify(command === 'build' ? APP_VERSION : 'dev') },
  build: {
    rollupOptions: {
      // Two pages: the office system, and the public event registration page (with its own link-preview tags).
      input: { main: resolve(__dirname, 'index.html'), register: resolve(__dirname, 'register.html'), card: resolve(__dirname, 'card.html'), invite: resolve(__dirname, 'invite.html'), crdb: resolve(__dirname, 'crdb.html'), control: resolve(__dirname, 'control.html'), live: resolve(__dirname, 'live.html') },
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
