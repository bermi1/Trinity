-- CRDB BMC 2026 moves to 10 – 11 December (cocktail on the 11th). Only the `inv` schema changes.
update inv.events set dates = '10 – 11 December 2026',
  passes = jsonb_set(jsonb_set(passes, '{0,days}', '["2026-12-10","2026-12-11"]'), '{1,days}', '["2026-12-11"]'),
  sms_text = 'CRDB Bank invites {name} to the Branch Managers Conference, 10-11 Dec 2026, Arusha. Confirm: {link}',
  voice_text = 'Habari {name}. Mimi ni {caller} kutoka CRDB Bank. Tunakukumbusha kuwa umealikwa kwenye Mkutano wa Mameneja wa Matawi wa CRDB 2026, tarehe kumi na kumi na moja Desemba, katika ukumbi wa Mount Meru, Arusha, na hafla ya cocktail tarehe kumi na moja, The Hub. Kama bado hujathibitisha, tafadhali tumia kiungo tulichokutumia kwa SMS. Asante, tukutane Arusha. CRDB ni mimi!'
where id = 'crdb-bmc-2026';

-- Venue: Mt Meru Hotel, Arusha (cocktail stays at The Hub). The SMS stays one part (160 characters) for most names.
update inv.events set venue = 'Mt Meru Hotel, Arusha',
  passes = jsonb_set(jsonb_set(passes, '{0,sub}', '"Main Hall · Mt Meru Hotel"'), '{0,venue}', '"Mt Meru Hotel, Arusha"'),
  sms_text = 'CRDB Bank invites {name} to Branch Managers Conference 10-11 Dec, Mt Meru Hotel Arusha. Confirm: {link}',
  voice_text = replace(voice_text, 'katika ukumbi wa Mount Meru, Arusha', 'katika Hoteli ya Mount Meru, Arusha')
where id in ('crdb-bmc-2026', 'crdb-bmc-2026-test');
