# Content for the Trinity Mark Solutions public site (cinematic dark rebuild).
# Only facts we hold are written here. Unknown figures are listed in TODOS, never shown as "0+".

# Public address used for canonical links, share images and the sitemap.
SITE = 'https://www.trinitymark.co.tz/website'
# Where the videos live: public/video. Cloudflare serves all of them (each under its 25 MB limit). Vercel gets only the short,
# light clips (see .vercelignore): the long project films used up its data allowance, so there they play from Google Drive.
VIDEO = '/video/'
HD_FILMS = ["film-vijana", "film-nandy", 'film-bm-conference', 'film-extra-mile', 'film-graduate-programme', 'film-instaprenyua', 'film-kopa-ngombe']  # project films that have a full HD file on that host
# The contact form's own "Send enquiry" posts here (supabase/functions/website-enquiry).
ENQUIRY_API = 'https://mvjodqspewbjyroygsre.supabase.co/functions/v1/website-enquiry'
PHONE = '+255 769 842 911'
PHONE_2 = '+255 769 005 060'
WA = '255769842911'
EMAIL = 'info@trinitymark.co.tz'
ADDRESS = '26 Hekima Street, Dar es Salaam, Tanzania'
INSTAGRAM = 'https://www.instagram.com/trinity_mark__solutions_/'
BRAND_LINE = 'We build the moments people remember.'
HERO_H1 = 'Events, exhibitions and branding, built end to end.'
HERO_LEAD = 'From the first concept to the last guest out, one Trinity team plans, designs, prints, builds and runs it for Tanzania’s banks, brands and institutions.'
MOTTO = 'Turning ideas into impactful experiences.'
SUMMARY = ('Events, exhibitions, branding and activations for Tanzania’s banks, brands and institutions, '
           'designed and built by our own crews.')

# Case studies. Each groups the real photos we hold for one piece of work.
WORK = [
  dict(slug='vijana-uchumi-challenge-2026', film=('film-vijana', '2:03'), t='Vijana Uchumi Challenge 2026', client='CRDB Bank Foundation & iMbeju', y='2026', where='Dar es Salaam', kind='Grand finale', imgs=['vijana-arch.webp', 'vijana-tent.webp', 'vijana-guests.webp', 'vijana-registration.webp', 'vijana-booth.webp'], brief='Stage the grand finale of a national youth enterprise challenge, from the entrance to the last seat.', built=['A sculpted arch entrance with full-width branded walls', 'A branded marquee with guest seating', 'Registration desks, exhibition booths and hall branding'], facts=[('Date', '5 July 2026'), ('City', 'Dar es Salaam'), ('Scope', 'Entrance, marquee, booths, branding')]),
  dict(slug='go-green-na-imbeju-2026', t='Go Green na iMbeju 2026', client='CRDB Bank Foundation & iMbeju', y='2026', where='Dodoma', kind='Launch and exhibition', imgs=['gogreen-arch.webp', 'gogreen-booth.webp', 'gogreen-wall.webp', 'gogreen-tree.webp'], brief='Bring a green programme to life with a walk-through setting outside the Jakaya Kikwete Convention Centre.', built=['A leaf-shaped arch entrance', 'Exhibition booths wrapped in living-wall prints', 'A metal tree centrepiece, turf and marquees'], facts=[('Year', '2026'), ('City', 'Dodoma'), ('Scope', 'Entrance, booths, branding')]),
  dict(slug='bunge-grand-bonanza-2026', t='CRDB Bank Bunge Grand Bonanza 2026', client='CRDB Bank', y='2026', where='Tanzania', kind='Sports day', imgs=['bunge-stand.webp', 'bunge-sign.webp', 'bunge-start.webp', 'bunge-court.webp', 'bunge-tent.webp'], brief='Dress a full day of sport for the Parliament of Tanzania, across the stands, the courts and the start line.', built=['Grandstand and touchline branding', 'A large 3D event sign', 'A start arch, guest marquee and exhibition area'], facts=[('Year', '2026'), ('Format', 'Sports day'), ('Scope', 'Venue branding, arch, marquee')]),
  dict(slug='malkia-wa-madini-2026', t='Malkia wa Madini', client='TAWOMA, with CRDB Bank Foundation & iMbeju', y='2026', where='Tanzania', kind='Gala evening', imgs=['malkia-stage.webp', 'malkia-wall.webp', 'malkia-entrance.webp', 'malkia-tables.webp'], brief='Set an elegant evening that celebrates women in mining.', built=['A stage with LED screen and branded podium', 'An uplit welcome wall and entrance frames', 'Guest seating and partner branding'], facts=[('Format', 'Gala evening'), ('Scope', 'Stage, lighting, branding')]),
  dict(slug='children-and-youth-program-2026', t='Children and Youth Program', client='CRDB Bank & CareHealth', y='2026', where='Tanzania', kind='Family programme', imgs=['youth-program-wall.webp', 'youth-program-boards.webp', 'youth-program-pool.webp', 'youth-program-tent.webp'], brief='Make a day for young savers feel bright, playful and easy to find your way around.', built=['A branded welcome wall and entrance pillars', 'Age-group boards around the pool', 'Marquees, turf and full site branding'], facts=[('Format', 'Family programme'), ('Scope', 'Site branding, marquees')]),
  dict(slug='sido-kitaifa-2026', t='SIDO National Exhibition 2026', client='SIDO, with CRDB Bank Foundation & iMbeju Youth', y='2026', where='Tanzania', kind='National exhibition', imgs=['sido-booth.webp', 'sido-stage.webp', 'sido-hall.webp', 'sido-crew.webp'], brief='Build the stage and rows of ready booths for a national exhibition of small industries.', built=['A main stage under a marquee', 'Rows of branded exhibition booths', 'Turf, plinths and wayfinding'], facts=[('Year', '2026'), ('Format', 'National exhibition'), ('Scope', 'Stage, booths, marquees')]),
  dict(slug='branch-managers-conference-2026', film=('film-bm-conference', '1:32'), t='Branch Managers Conference 2026', client='CRDB Bank', y='2026',
       where='Arusha', kind='Conference',
       imgs=['bmc-front.webp', 'bmc-stage.webp', 'bmc-safari.webp', 'bm-conf-2026.webp'],
       brief='Give the bank’s yearly branch managers conference an entrance people talk about, built around its theme.',
       built=['A timber and greenery walkway entrance with themed signage', 'Branded backdrops across the conference centre front', 'Full branding and set-up inside the venue'],
       facts=[('Year', '2026'), ('City', 'Arusha'), ('Scope', 'Entrance, branding, set-up')]),
  dict(slug='half-time-show-2026', t='Half Time Show 2026', client='Half Time Show', y='2026',
       where='Tanzania', kind='Live comedy show',
       imgs=['halftime-set.webp', 'halftime-stage.webp', 'halftime-booth.webp', 'halftime-registration.webp'],
       brief='Turn a conference hall into a bright, playful home for a live comedy night and its sponsors.',
       built=['A themed stage wall carrying every sponsor', 'A runway stage with lounge seating for the audience',
              'Photo booth and registration desk in the show’s own look'],
       facts=[('Year', '2026'), ('Format', 'Live comedy show'), ('Scope', 'Set, stage, booth, registration')]),
  dict(slug='instaprenyua-2026', film=('film-instaprenyua', '1:31'), t='Instaprenyua 2026', client='CRDB Bank', y='2026',
       where='Tanzania', kind='Entrepreneurs forum',
       imgs=['insta-hall.webp', 'insta-round.webp', 'insta-arch.webp', 'insta-build.webp'],
       brief='Build a clean, stage-in-the-round forum hall for young entrepreneurs, from bare floor to show day.',
       built=['A tiered round stage built on site by our crew', 'LED screen, wrap-around branded walls and lighting',
              'Theatre seating dressed in white for a full house'],
       facts=[('Year', '2026'), ('Format', 'Forum, stage in the round'), ('Scope', 'Stage, LED, branding, seating')]),
  dict(slug='graduate-programme-2026', film=('film-graduate-programme', '1:42'), t='Graduate Programme 2026', client='CRDB Bank, with Niajiri', y='2026',
       where='Tanzania', kind='Staff programme',
       imgs=['graduate-stage.webp', 'graduate-wall.webp', 'crew-ballroom.webp', 'graduate-corridor.webp'],
       brief='Turn a hotel ballroom and its corridors into one branded home for the bank’s graduate programme.',
       built=['A full-width stage with an LED screen and lit side walls', 'A backlit photo wall and a branded corridor entrance', 'Dressed round tables with programme centrepieces'],
       facts=[('Year', '2026'), ('Venue', 'Hotel ballroom'), ('Scope', 'Stage, LED, photo wall, tables')]),
  dict(slug='youth-leadership-summit-2026', t='Youth Leadership Summit 2026', client='CRDB Bank', y='2026',
       where='Dar es Salaam', kind='Summit',
       imgs=['youth-summit-2026.webp'],
       brief='Stage a confident, youthful summit look for the bank’s young leaders programme.',
       built=['A white tiered stage with LED screen', 'Angled side wings carrying the speakers and theme', 'Panel seating and lectern set for the sessions'],
       facts=[('Year', '2026'), ('Format', 'Summit'), ('Scope', 'Stage, LED, branding')]),
  dict(slug='customer-service-week-2026', film=('film-extra-mile', '1:32'), t='Customer Service Week 2026', client='CRDB Bank', y='2026',
       where='Tanzania', kind='Corporate event',
       imgs=['csw-extra-mile.webp'],
       brief='Launch Customer Service Week under its theme, The Extra Mile, in a full auditorium.',
       built=['A stage set with LED wall and themed pillars', 'Branding across the hall in the campaign colours', 'Camera-ready set for the live stream'],
       facts=[('Year', '2026'), ('Theme', 'The Extra Mile'), ('Scope', 'Stage, LED, branding')]),
  dict(slug='evening-garden-wedding-2026', film=('film-wedding-decor', '0:17'), t='Evening Garden Wedding', client='Private client', y='2026',
       where='Tanzania', kind='Wedding',
       imgs=['wedding-arch.webp', 'wedding-stage.webp', 'wedding-aisle.webp'],
       brief='Dress an open-air venue for a wedding that begins at dusk and glows all evening.',
       built=['A floral arch entrance with draped fabric', 'A lit stage framed with flowers and gold panels', 'A mirrored aisle under a canopy of string lights'],
       facts=[('Year', '2026'), ('Setting', 'Open air, evening'), ('Scope', 'Entrance, stage, aisle, lighting')]),
  dict(slug='she-committee-agm-2026', t='SHE Committee AGM 2026', client='CRDB Bank', y='2026',
       where='Johari Rotana, Dar es Salaam', kind='Annual general meeting',
       imgs=['she-agm-2026.webp'],
       brief='Dress a hotel ballroom stage for the bank’s women’s committee annual meeting.',
       built=['A white stage and backdrop in the committee’s look', 'Lectern and stage dressing', 'Room branding and set-up'],
       facts=[('Year', '2026'), ('Venue', 'Johari Rotana'), ('Scope', 'Stage, backdrop, set-up')]),
  dict(slug='eaco-post-logistics-forum-2026', t='EACO Post & Logistics Forum 2026', client='East African Communications Organisation', y='2026',
       where='Arusha', kind='Regional forum',
       imgs=['eaco-forum-2026.webp'],
       brief='Set up the 5th Annual EACO Post and Logistics Forum for delegates from across East Africa.',
       built=['Stage backdrop and side panels in the forum look', 'Screens, lectern and delegate tables', 'Floral dressing and room layout'],
       facts=[('Year', '2026'), ('City', 'Arusha'), ('Scope', 'Backdrop, AV, room set-up')]),
  dict(slug='nandy-festival-2026', film=('film-nandy', '1:24'), t='Nandy Festival 2026', client='CRDB Bank', y='2026',
       where='Tanzania', kind='Festival activation',
       imgs=['nandy-konekt.webp', 'nandy-konekt-2.webp'],
       brief='Build a brand space at a music festival where fans stop, pose and connect with the bank.',
       built=['A sculpted arch booth themed around music', 'Photo moments for fans', 'Turf, lighting and branding on site'],
       facts=[('Year', '2026'), ('Format', 'Festival booth'), ('Scope', 'Booth build, branding')]),
  dict(slug='darling-stronger-together-2026', t='Darling Stronger Together Tour', client='Darling Hair Tanzania', y='2026',
       where='Mbeya and Mwanza', kind='Brand tour',
       imgs=['darling-mbeya.webp', 'darling-mwanza.webp'],
       brief='Take the Darling event to new cities with the same look and finish in every hall.',
       built=['Full-wall brand backdrops with the campaign faces', 'Stage, seating and table layout', 'Product displays and branded pillars'],
       facts=[('Year', '2026'), ('Cities', 'Mbeya, Mwanza'), ('Scope', 'Backdrops, stage, set-up')]),
  dict(slug='kopa-ngombe-lipa-maziwa-2026', film=('film-kopa-ngombe', '1:36'), t='Kopa Ng’ombe Lipa Maziwa Launch', client='CRDB Bank Foundation', y='2026',
       where='Tanzania', kind='Programme launch',
       imgs=['kopa-stands.webp', 'kopa-booth.webp', 'kopa-dance.webp', 'kopa-ngombe.webp'],
       brief='Launch a livestock financing programme for farmers in an open-air venue.',
       built=['A large branded tent and stage', 'Head table and backdrop in the programme look', 'Red carpet and guest seating'],
       facts=[('Year', '2026'), ('Format', 'Outdoor launch'), ('Scope', 'Tent, stage, branding')]),
  dict(slug='deaf-week-moshi-2026', t='International Week of Deaf People', client='CRDB Bank', y='2026',
       where='Moshi', kind='Community activation',
       imgs=['deaf-week-moshi.webp'],
       brief='Give the bank a welcoming presence at the International Week of Deaf People.',
       built=['A branded tent with service desks', 'Turf flooring and entrance frame', 'Branding across the space'],
       facts=[('Year', '2026'), ('City', 'Moshi'), ('Scope', 'Tent, branding, set-up')]),
  dict(slug='marathon-registration-2026', t='Marathon 2026 Registration Booth', client='CRDB Bank', y='2026',
       where='Dar es Salaam', kind='Retail activation',
       imgs=['marathon-booth-2026.webp'],
       brief='Help runners sign up for the marathon with a booth inside a busy mall.',
       built=['A turf-floored registration booth', 'QR scan-to-register sign', 'Branded desk, pillars and canopy'],
       facts=[('Year', '2026'), ('Place', 'Shopping mall'), ('Scope', 'Booth build, branding')]),
  dict(slug='foundation-agm-2026', t='CRDB Bank Foundation AGM 2026', client='CRDB Bank Foundation', y='2026',
       where='Dar es Salaam', kind='Annual general meeting',
       imgs=['foundation-agm-2026.webp'],
       brief='Brand the foundation’s 4th annual general meeting around its theme of enterprise and innovation.',
       built=['A large angled welcome wall', 'Turf and plant dressing', 'Venue branding throughout'],
       facts=[('Year', '2026'), ('Edition', '4th AGM'), ('Scope', 'Welcome wall, branding')]),
  dict(slug='rusumo-branch-launch-2026', t='Rusumo Branch Launch', client='CRDB Bank', y='2026',
       where='Rusumo, Kagera', kind='Branch launch',
       imgs=['rusumo-branch-2026.webp'],
       brief='Open a new branch in Kagera with a proper welcome for the community.',
       built=['A branded welcome wall', 'Entrance arch over the branch door', 'Turf carpet from the road to the door'],
       facts=[('Year', '2026'), ('Region', 'Kagera'), ('Scope', 'Arch, wall, turf')]),
  dict(slug='hbs-graduation-2026', t='Graduation 2026', client='Hanna Bennie Schools', y='2026',
       where='Dar es Salaam', kind='School ceremony',
       imgs=['hbs-graduation-2026.webp'],
       brief='Stage an outdoor graduation that feels like a festival day for families.',
       built=['Truss roof stage with full backdrop', 'Sound and band set-up', 'Red carpet and guest seating'],
       facts=[('Year', '2026'), ('Format', 'Outdoor ceremony'), ('Scope', 'Stage, truss, sound')]),
  dict(slug='caf-chan-2025', t='CAF CHAN 2024, played in 2025', client='CAF African Nations Championship', y='2025',
       where='Benjamin Mkapa Stadium, Dar es Salaam', kind='Stadium branding & fan experience',
       imgs=['chan-2.webp', 'chan-1.webp', 'chan-3.webp'],
       brief='Bring the continental championship to life inside and around the national stadium, for fans and partners on every match day.',
       built=['Stadium branding across the venue', 'The Celebrate Africa booth: shade-sail structure, graphics and a turf deck',
              'Volunteer crews and fan engagement on match days', 'On-ground coordination with the organisers'],
       facts=[('Year', '2025'), ('Venue', 'Benjamin Mkapa Stadium'), ('Scope', 'Branding, booth build, crews')]),
  dict(slug='staff-wellness-day-2026', t='Staff Wellness Day', client='CRDB Bank', y='2026',
       where='Dar es Salaam', kind='Staff activation',
       imgs=['wellness-group.webp', 'wellness-workout.webp', 'wellness-stage.webp'],
       brief='A full day outdoors to get staff moving, with leaders on stage and a programme of talks and fitness.',
       built=['An open-air stage with sound and lounge seating', 'Branded walls lining the field',
              'A guided mass workout led from the stage', 'Programme flow and guest handling on the day'],
       facts=[('Year', '2026'), ('Format', 'Open-air, full day'), ('Scope', 'Stage, branding, programme')]),
  dict(slug='kilimo-sasa-launch-2026', t='iMbeju Kilimo Sasa Launch', client='CRDB Bank Foundation & Rabo Foundation', y='2026',
       where='Dar es Salaam', kind='Launch & smart registration',
       imgs=['kilimo-hall.webp', 'kilimo-stage.webp', 'kilimo-registration.webp'], cover='kilimo-registration.webp',
       brief='Launch an agriculture programme to partners and farmers, with every guest registered quickly and the room telling the farmers’ story.',
       built=['A white stage with a full LED wall, podium and partner backdrops', 'QR self check-in kiosk and branded registration desk',
              'A chandelier ballroom dressed with banquet tables', 'Farmer-story backdrops around the room'],
       facts=[('Year', '2026'), ('Check-in', 'QR, one guest at a time'), ('Scope', 'Stage, LED, registration, venue')]),
  dict(slug='supa-cup-2026', t='Supa Cup 2026', client='CRDB Bank', y='2026',
       where='Dar es Salaam', kind='Sports activation',
       imgs=['supacup-arch.webp', 'supercup-1.webp', 'supacup-ushers.webp'],
       brief='Dress the staff football finals like a real cup final, from the arrival arch to the trophy moment.',
       built=['A branded champions arch and field set-up', 'A trained usher team in event uniform', 'Trophy and medal ceremony flow'],
       facts=[('Year', '2026'), ('Event', 'Staff football finals'), ('Scope', 'Arch, field, ushers')]),
  dict(slug='super-cup-finals-2024', t='Super Cup Finals 2024', client='CRDB Bank', y='2024',
       where='National Stadium, Arusha', kind='Sports activation',
       imgs=['supercup-1.webp', 'supercup-2.webp'],
       brief='Stage the grand final of the employees’ football competition and its celebration.',
       built=['Stage and branding at the stadium', 'Hostesses and guest handling', 'Trophy presentation and celebration staging'],
       facts=[('Year', '2024'), ('City', 'Arusha'), ('Scope', 'Stage, branding, hostesses')]),
  dict(slug='kkkt-fundraising-2025', t='KKKT Fundraising Ceremony', client='KKKT', y='2025',
       where='Diamond Jubilee, Dar es Salaam', kind='National ceremony',
       imgs=['kkkt-1.webp'], soft=True,
       brief='A national fundraising ceremony led by the Archbishop, with President H.E. Dr. Samia Suluhu Hassan as guest of honour.',
       built=['Stage and hall set-up for a state-level guest list', 'Protocol and guest flow', 'Branding throughout the venue'],
       facts=[('Year', '2025'), ('Venue', 'Diamond Jubilee Hall'), ('Guest of honour', 'H.E. the President')]),
  dict(slug='kinondoni-branch-launch-2025', t='Kinondoni Branch Launch', client='CRDB Bank', y='2025',
       where='Dar es Salaam', kind='Brand launch',
       imgs=['kinondoni-1.webp'], soft=True,
       brief='Open a new branch with an evening launch that carried the bank’s colours into every corner of the room.',
       built=['A green-lit ballroom with chandeliers', 'Branded seating and stage', 'Launch programme management'],
       facts=[('Year', '2025'), ('Format', 'Evening launch'), ('Scope', 'Venue, stage, programme')]),
  dict(slug='smart-mifugo-launch-2025', t='Smart Mifugo Launch', client='CRDB Insurance', y='2025',
       where='Dar es Salaam', kind='Product launch',
       imgs=['mifugo-1.webp'], soft=True,
       brief='Launch a livestock insurance platform with a set that made the product instantly clear.',
       built=['A themed ranch stage set', 'Product launch staging and branding'],
       facts=[('Year', '2025'), ('Product', 'Livestock insurance'), ('Scope', 'Themed set, stage')]),
  dict(slug='venue-set-ups', t='Venue set-ups', client='Various clients', y='2025',
       where='Dar es Salaam', kind='Themed venues',
       imgs=['setup-garden.webp', 'setup-tables.webp', 'setup-hall.webp', 'setup-set.webp'],
       brief='Gardens, marquees and halls dressed for receptions, banquets and full-day programmes.',
       built=['Landscaped garden reception with a water feature', 'Marquee hall with chandeliers and banquet tables',
              'Conference hall set-up', 'Outdoor themed set'],
       facts=[('Formats', 'Garden, marquee, hall'), ('Scope', 'Structures, décor, furniture')]),
]

SERVICES = [
  dict(id='events', t='Events & conferences', img='kilimo-hall.webp', chip='setup-hall.webp', short='Launches, AGMs, ceremonies',
       p='Conferences, AGMs, launches and ceremonies. We plan the programme, build the stage, run sound and protocol, and look after every guest.'),
  dict(id='exhibitions', t='Exhibitions & stands', img='chan-3.webp', chip='chan-3.webp', short='Booths and pavilions',
       p='Booths, pavilions and branded stands designed for heavy footfall, built in-house and installed on time.'),
  dict(id='branding', t='Branding & printing', img='supacup-setup.webp', chip='supacup-setup.webp', short='Arches, walls, stadium wraps',
       p='Stadium wraps, backdrops, arches, signage and lit brand walls, printed and fitted by our own crews.'),
  dict(id='activations', t='Brand activations', img='supacup-ushers.webp', chip='supercup-2.webp', short='Ushers, ambassadors, fan zones',
       p='Roadshows, fan zones and staff days, with trained ambassadors, ushers and hostesses who represent your brand.'),
]

# The full 360: eight services on the turning ring. (id, name, line, picture, focus, link, icon paths). Names, lines and icons come from the sponsor film.
WHEEL = [
  ('marketing', 'Marketing agency', 'Strategy, campaigns and brand visibility.', 'darling-mwanza.webp', '62% 50%', 'services/#marketing',
   '<path d="M14 40h10l22-12v40L24 56H14z"/><path d="M24 56l4 14h8l-3-14"/><path d="M54 38c4 3 4 17 0 20"/><path d="M60 32c8 6 8 26 0 32"/>'),
  ('events', 'Events & conferences', 'Planning, stage, sound, seating and on-site teams.', 'bmc-stage.webp', '58% 50%', 'services/events/',
   '<path d="M10 72h76"/><path d="M16 72V50h64v22"/><path d="M48 50V30"/><rect x="42" y="14" width="12" height="18" rx="6"/><path d="M26 50V40M70 50V40"/><path d="M20 40h12M64 40h12"/>'),
  ('exhibitions', 'Exhibitions & stands', 'Booths, pavilions and branded stands, built in-house.', 'chan-3.webp', '60% 50%', 'services/exhibitions/',
   '<path d="M12 38l8-20h56l8 20"/><path d="M12 38c0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0"/><path d="M18 48v32h60V48"/><path d="M38 80V60h20v20"/>'),
  ('activations', 'Brand activations', 'Launches, roadshows and campaigns that put brands in front of people.', 'supercup-2.webp', '46% 50%', 'services/activations/',
   '<path d="M48 12c12 10 16 26 10 44H38c-6-18-2-34 10-44z"/><circle cx="48" cy="34" r="5"/><path d="M38 56l-8 10 10-2M58 56l8 10-10-2"/><path d="M44 66l4 12 4-12"/>'),
  ('branding', 'Branding & printing', 'Banners, roll-ups, signage, merchandise and stationery.', 'supacup-arch.webp', '66% 50%', 'services/branding/',
   '<rect x="24" y="12" width="48" height="20" rx="2"/><rect x="12" y="32" width="72" height="28" rx="4"/><rect x="26" y="50" width="44" height="30" rx="2"/><path d="M34 62h28M34 70h20"/><circle cx="72" cy="42" r="2.5"/>'),
  ('production', 'Production & set-up', 'Stands, backdrops and décor, built and installed.', 'crew-ballroom.webp', '54% 50%', 'services/#production',
   '<path d="M48 10l32 18v36L48 82 16 64V28z"/><path d="M16 28l32 18 32-18M48 46v36"/>'),
  ('celebrations', 'Weddings & celebrations', 'Décor, stage and lighting for private parties.', 'wedding-arch.webp', '50% 50%', 'services/#celebrations',
   '<circle cx="36" cy="56" r="22"/><circle cx="60" cy="56" r="22"/><path d="M40 22l8-10 8 10-8 9z"/>'),
  ('protocol', 'Ushers & protocol', 'Hostesses, ushers and ambassadors, trained and styled to your event.', 'supercup-1.webp', '18% 50%', 'services/#protocol',
   '<circle cx="48" cy="26" r="13"/><path d="M20 82c0-20 11-32 28-32s28 12 28 32"/><path d="M40 52l8 12 8-12M48 64v18"/>'),
]

CLIENT_LOGOS = [('CRDB Bank','crdb'),('Huawei','huawei'),('Tecno Mobile','tecno'),('Halotel','halotel'),('Absa Tanzania','absa'),
  ('NBC Bank','nbc'),('Tanzania Commercial Bank','tcb'),('UNDP','undp'),('CAF African Nations Championship','caf-chan'),
  ('Government of Tanzania','government'),('KKKT','kkkt'),('Puma Energy','puma'),('CRDB Bank Foundation','crdb-foundation'),
  ('CRDB Insurance','crdb-insurance'),('TCRA','tcra'),('Philip Morris International','pmi'),('Sika','sika'),('Knauf','knauf'),
  ("Jack Daniel's",'jack-daniels'),('Sayona','sayona'),('Raha','raha'),('WeFarm','wefarm'),('TMX','tmx'),('Darling','darling')]

LEADERS = [
  dict(n='Thadeo Trazias', r='Managing Director', img='lead-thadeo.webp'),
  dict(n='Godfrey Maxmillian', r='General Manager', img='lead-godfrey.webp'),
  dict(n='Obeid Kaniemba', r='Creative Director', img='lead-obeid.webp'),
]

WHY = [
  ('One accountable team', 'We plan, design, build and run it, so you deal with one partner from the brief to the breakdown.'),
  ('Built in-house', 'Our own printing, fabrication and equipment keep quality and timing in our hands.'),
  ('Live and digital', 'We pair the moment in the room with digital touches, from QR check-in to content for your channels.'),
  ('Ready for scale', 'From a branch launch to a national stadium, backed by our own equipment and trusted banking partners.'),
]

TEAM = [
  dict(t='Production crew', img='crew-build.webp', p='Stage, sound, LED and set builders, from load-in to breakdown.'),
  dict(t='Hostesses and ushers', img='supacup-ushers.webp', p='Guest welcome, seating and protocol, styled to your event.'),
  dict(t='Brand ambassadors', img='supercup-1.webp', p='Trained teams who represent your brand and talk to your audience.'),
]

STEPS = [('Listen', 'We start from your goal, your audience and your budget.'),
         ('Design', 'Concept, layout and artwork you can see before anything is built.'),
         ('Build', 'Our crews print, fabricate and install, on site and on time.'),
         ('Run', 'We run the day, from the first guest in to the last one out.')]

# Figures we can state today. Everything else waits for Trinity (see TODOS).
PROOF = [(str(len(CLIENT_LOGOS)), 'brands and institutions served'),
         (str(len(WORK)), 'flagship projects on show'),
         ('2', 'cities: Dar es Salaam and Arusha'),
         ('4', 'services under one roof')]

TODOS = [
  'Real event video footage to replace the photo reel in the hero.',
  'Years in business (founding year).',
  'Total events delivered and total guests served, for the figures strip.',
  'Results in numbers for each case study (guests, days to build, reach).',
  'A client quote for each case study, with the client’s permission.',
  'Team names and photos, if Trinity wants people shown by name.',
  'Swahili versions of each page.',
]

# Instagram reels shown on the site (embedded, played from Instagram).
# Instagram reels. Events that already have a full film on the page are left out.
REELS = [('Dg71QPDoL0a', 'Supa Cup Grand Finale 2026', 'supacup-ushers-640.webp'),
         ('DfH6VPEt3o9', 'Half Time Show 2026', 'halftime-stage-640.webp'),
         ('Dd02j49RgHo', 'Nandy Festival 2026', 'nandy-konekt-2-640.webp'),
         ('Dc6BPaNNnUw', 'Nsekela Cup Final 2026', ''),
         ('DdWunXPtFtT', 'Tanzania Green Summit 2026', ''),
         ('DakOvY5tvL4', 'Vijana Uchumi Challenge 2026', '')]

# The "how it happens" sequence on the home page: word, line, clip.
MAKE = [
  ('Measure', 'We start with your space and your plan.', 'word-measure'),
  ('Cut', 'We shape the timber, the panels and the print.', 'word-cut'),
  ('Build', 'Our crew puts it together on site.', 'word-build'),
  ('It comes alive.', 'Then the lights go up and your guests walk in.', 'word-alive'),
]

# Real projects shown under each service.
SERVICE_WORK = {
  'events': ['branch-managers-conference-2026', 'graduate-programme-2026', 'instaprenyua-2026'],
  'exhibitions': ['sido-kitaifa-2026', 'kopa-ngombe-lipa-maziwa-2026', 'nandy-festival-2026'],
  'branding': ['supa-cup-2026', 'half-time-show-2026', 'customer-service-week-2026'],
  'activations': ['staff-wellness-day-2026', 'supa-cup-2026', 'nandy-festival-2026'],
}
SERVICE_NEED = {'events': 'Event or conference', 'exhibitions': 'Exhibition stand', 'branding': 'Branding and printing', 'activations': 'Brand activation'}
CAPABILITIES = ['Concept and design', 'Printing', 'Fabrication', 'Stage and set building', 'Sound', 'LED and lighting', 'Ushers and protocol', 'QR check-in']

# The best work, in the order it is shown. (project, picture, short moving preview or None)
BEST = [
  ('branch-managers-conference-2026', 'bmc-front-tile.webp', 'loop-bmc'),
  ('vijana-uchumi-challenge-2026', 'vijana-arch.webp', 'loop-vijana'),
  ('bunge-grand-bonanza-2026', 'bunge-stand.webp', None),
  ('go-green-na-imbeju-2026', 'gogreen-arch.webp', 'loop-gogreen'),
  ('evening-garden-wedding-2026', 'wedding-arch.webp', 'loop-wedding'),
  ('malkia-wa-madini-2026', 'malkia-stage.webp', None),
  ('customer-service-week-2026', 'csw-extra-mile.webp', 'loop-mile'),
  ('instaprenyua-2026', 'insta-hall-tile.webp', 'loop-insta'),
  ('half-time-show-2026', 'halftime-set.webp', None),
  ('kopa-ngombe-lipa-maziwa-2026', 'kopa-stands-tile.webp', 'loop-kopa'),
  ('nandy-festival-2026', 'nandy-konekt.webp', 'loop-nandy'),
  ('graduate-programme-2026', 'graduate-room.webp', 'loop-graduate'),
  ('caf-chan-2025', 'chan-2.webp', None),
]
# The library: every project, sorted so a visitor finds their own kind of event. A project not named here is 'corporate'.
LIBRARY = [('corporate', 'Conferences & corporate'), ('launch', 'Launches'), ('sport', 'Sport & festivals'), ('stand', 'Exhibitions & stands'), ('party', 'Weddings & celebrations')]
KIND = {
  'launch': ['go-green-na-imbeju-2026', 'kopa-ngombe-lipa-maziwa-2026', 'kilimo-sasa-launch-2026', 'rusumo-branch-launch-2026', 'kinondoni-branch-launch-2025', 'smart-mifugo-launch-2025'],
  'sport': ['bunge-grand-bonanza-2026', 'supa-cup-2026', 'super-cup-finals-2024', 'caf-chan-2025', 'nandy-festival-2026', 'half-time-show-2026', 'staff-wellness-day-2026', 'children-and-youth-program-2026', 'darling-stronger-together-2026'],
  'stand': ['sido-kitaifa-2026', 'marathon-registration-2026', 'deaf-week-moshi-2026'],
  'party': ['evening-garden-wedding-2026', 'malkia-wa-madini-2026', 'hbs-graduation-2026', 'kkkt-fundraising-2025', 'venue-set-ups'],
}
LOOP = {b[0]: b[2] for b in BEST if b[2]}
STATEMENT = 'One Trinity team plans, designs, prints, builds and runs your event, from the first idea to the last guest out.'

# The hero film (public/video/hero-hd.mp4): eight shots of 2.15 seconds, in this order. (project, name on screen, place)
HERO = [
  ('customer-service-week-2026', 'Customer Service Week', 'CRDB Bank'),
  ('vijana-uchumi-challenge-2026', 'Vijana Uchumi Challenge', 'Dar es Salaam'),
  ('kopa-ngombe-lipa-maziwa-2026', 'Kopa Ng’ombe Lipa Maziwa', 'iMbeju'),
  ('go-green-na-imbeju-2026', 'Go Green na iMbeju', 'Dodoma'),
  ('instaprenyua-2026', 'Instaprenyua', 'CRDB Bank'),
  ('branch-managers-conference-2026', 'Branch Managers Conference', 'Arusha'),
  ('nandy-festival-2026', 'Nandy Festival', 'CRDB Bank'),
  ('evening-garden-wedding-2026', 'Evening Garden Wedding', 'Private client'),
]
# Each project film in the shared Google Drive folder: used when our own copy is not on the host.
DRIVE = {
  'film-bm-conference': '1KA7HYw2n3IULtHEP_cdxyV4SBTiT12he',
  'film-extra-mile': '1n5uKH4kfEp9bdwEUFHyOxGa-Vx6jAZlP',
  'film-instaprenyua': '14jIvxM7yr7ZfdawIbCk_3Rbf7gt36fbf',
  'film-kopa-ngombe': '16c6ZpxEQAfeAqff9A5j41fivv9t3qmdm',
  'film-nandy': '1tspVX1nszD-chN1e4ToXX2Yd_7Oc-GJv',
  'film-vijana': '1YrIqwSgJp-QbDFn7G5OO6bTxnD1u5yXG',
}
