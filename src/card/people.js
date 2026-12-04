// Digital business cards (NFC card + QR). One entry per person; the page is /card/<slug>.
// BASE is the address written into the NFC chips and printed in the QR: set it to the final domain BEFORE
// printing or writing chips (they can't be changed afterwards).
export const BASE = 'https://trinityssite.vercel.app';

export const COMPANY = {
  name: 'Trinity Mark Solutions',
  legal: 'Trinity Mark Solutions Ltd',
  web: 'https://www.trinitymark.co.tz',
  webLabel: 'www.trinitymark.co.tz',
  street: '26 Hekima St.',
  city: 'Dar es Salaam',
  country: 'Tanzania',
  map: 'https://www.google.com/maps/search/?api=1&query=26+Hekima+Street+Dar+es+Salaam',
  email: 'trinitymarksolutionsltd@gmail.com',
  // Short company brief shown on the page (edit freely).
  about: 'A creative event management and brand experience company turning strategic ideas into seamless, high-impact live moments.',
  tagline: '360 Degree Marketing',
  motto: 'Turning ideas into impactful experiences',
  kind: 'Events · Brand experience · Marketing agency',
  services: [
    ['Marketing agency', '360-degree marketing: strategy, campaigns and brand visibility'],
    ['Events & conferences', 'Planning, stage, sound, seating and on-site teams'],
    ['Brand activations', 'Launches, roadshows and campaigns that put brands in front of people'],
    ['Branding & printing', 'Banners, roll-ups, signage, merchandise and stationery'],
    ['Production & set-up', 'Stands, backdrops and décor, built and installed']
  ]
};

export const PEOPLE = {
  thadeo: {
    first: 'Thadeo', middle: 'Illenius', last: 'Trazias',
    name: 'Thadeo Illenius Trazias',
    title: 'Managing Director',
    phone: '+255769842911', phoneLabel: '+255 769 842 911',
    whatsapp: '255769842911',
    email: 'thadeo.trazias@trinitymark.co.tz'
  }
};

export const cardUrl = slug => BASE + '/card/' + slug;
// Written into the NFC chip: opens the card page and goes straight to "add contact".
export const nfcUrl = slug => cardUrl(slug) + '?save';
