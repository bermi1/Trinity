# Content for the Trinity Mark Solutions public site (cinematic dark rebuild).
# Only facts we hold are written here. Unknown figures are listed in TODOS, never shown as "0+".

SITE = 'https://www.trinitymark.co.tz'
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
  dict(slug='half-time-show-2026', t='Half Time Show 2026', client='Half Time Show', y='2026',
       where='Tanzania', kind='Live comedy show',
       imgs=['halftime-set.webp', 'halftime-stage.webp', 'halftime-booth.webp', 'halftime-registration.webp'],
       brief='Turn a conference hall into a bright, playful home for a live comedy night and its sponsors.',
       built=['A themed stage wall carrying every sponsor', 'A runway stage with lounge seating for the audience',
              'Photo booth and registration desk in the show’s own look'],
       facts=[('Year', '2026'), ('Format', 'Live comedy show'), ('Scope', 'Set, stage, booth, registration')]),
  dict(slug='instaprenyua-2026', t='Instaprenyua 2026', client='CRDB Bank', y='2026',
       where='Tanzania', kind='Entrepreneurs forum',
       imgs=['insta-hall.webp', 'insta-hall-3.webp', 'insta-hall-2.webp', 'insta-build.webp'],
       brief='Build a clean, stage-in-the-round forum hall for young entrepreneurs, from bare floor to show day.',
       built=['A tiered round stage built on site by our crew', 'LED screen, wrap-around branded walls and lighting',
              'Theatre seating dressed in white for a full house'],
       facts=[('Year', '2026'), ('Format', 'Forum, stage in the round'), ('Scope', 'Stage, LED, branding, seating')]),
  dict(slug='caf-chan-2025', t='CAF CHAN Championship', client='CAF African Nations Championship', y='2025',
       where='Benjamin Mkapa Stadium, Dar es Salaam', kind='Stadium branding & fan experience',
       imgs=['chan-1.webp', 'chan-2.webp', 'chan-3.webp'],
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
  dict(slug='kilimo-sasa-launch-2026', t='Imbeju Kilimo Sasa Launch', client='CRDB Bank Foundation & Rabo Foundation', y='2026',
       where='Dar es Salaam', kind='Launch & smart registration',
       imgs=['kilimo-hall.webp', 'kilimo-stage.webp', 'kilimo-registration.webp'], cover='kilimo-registration.webp',
       brief='Launch an agriculture programme to partners and farmers, with every guest registered quickly and the room telling the farmers’ story.',
       built=['A white stage with a full LED wall, podium and partner backdrops', 'QR self check-in kiosk and branded registration desk',
              'A chandelier ballroom dressed with banquet tables', 'Farmer-story backdrops around the room'],
       facts=[('Year', '2026'), ('Check-in', 'QR, one guest at a time'), ('Scope', 'Stage, LED, registration, venue')]),
  dict(slug='supa-cup-2026', t='Supa Cup 2026', client='CRDB Bank', y='2026',
       where='Dar es Salaam', kind='Sports activation',
       imgs=['supacup-arch.webp', 'supacup-setup.webp', 'supacup-ushers.webp'],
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
  dict(slug='sell-to-survive-2025', t='Sell to Survive Accelerator Handover', client='Sell to Survive Accelerator', y='2025',
       where='Dar es Salaam', kind='Branded walkway',
       imgs=['bonanza-1.webp'],
       brief='Turn the guests’ arrival into the first moment of the night.',
       built=['A full turf walkway', 'Lit brand walls along the arrival route'],
       facts=[('Year', '2025'), ('Format', 'Evening handover'), ('Scope', 'Walkway, lit branding')]),
  dict(slug='misufini-desks-handover-2025', t='Misufini Desks Handover', client='Community handover', y='2025',
       where='Tanzania', kind='Community event',
       imgs=['misufini-1.webp'],
       brief='Celebrate a desks handover with the community, the school and partners.',
       built=['Stage and sound', 'Live entertainment', 'Event coordination'],
       facts=[('Year', '2025'), ('Format', 'Community ceremony'), ('Scope', 'Stage, sound, show')]),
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
  dict(id='branding', t='Branding & printing', img='supacup-setup.webp', chip='bonanza-1.webp', short='Arches, walls, stadium wraps',
       p='Stadium wraps, backdrops, arches, signage and lit brand walls, printed and fitted by our own crews.'),
  dict(id='activations', t='Brand activations', img='supacup-ushers.webp', chip='supercup-2.webp', short='Ushers, ambassadors, fan zones',
       p='Roadshows, fan zones and staff days, with trained ambassadors, ushers and hostesses who represent your brand.'),
]

CLIENT_LOGOS = [('CRDB Bank','crdb'),('Huawei','huawei'),('Tecno Mobile','tecno'),('Halotel','halotel'),('Absa Tanzania','absa'),
  ('NBC Bank','nbc'),('Tanzania Commercial Bank','tcb'),('UNDP','undp'),('CAF African Nations Championship','caf-chan'),
  ('Government of Tanzania','government'),('KKKT','kkkt'),('Puma Energy','puma'),('Yara','yara'),('Jameson','jameson'),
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
  dict(t='Brand ambassadors', img='chan-1.webp', p='Trained teams who represent your brand and talk to your audience.'),
  dict(t='Hostesses & ushers', img='supacup-ushers.webp', p='Guest welcome, seating and protocol, styled to your event.'),
  dict(t='Production crew', img='kilimo-stage.webp', p='Stage, sound, LED and set builders, from load-in to breakdown.'),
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
