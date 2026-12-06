// "Add to calendar": one .ics file with an all-day entry for each part of the event the guest holds a pass for.
// Times are not fixed in the data, so the entries are all-day (the phone's calendar still reminds them).
const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const ymd = s => String(s).replace(/-/g, '');
const next = s => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

export function icsText(event, passes) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trinity Mark Solutions//Invitations//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  passes.forEach(({ pass, code }) => {
    const days = (pass.days || []).slice().sort();
    if (!days.length) return;
    out.push('BEGIN:VEVENT', 'UID:' + (code || pass.kind) + '@trinitymark', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + ymd(days[0]), 'DTEND;VALUE=DATE:' + ymd(next(days[days.length - 1])),
      'SUMMARY:' + esc('CRDB · ' + pass.label),
      'LOCATION:' + esc([pass.sub, pass.venue].filter(Boolean).join(', ')),
      'DESCRIPTION:' + esc([event.title, pass.time, 'Bring your pass (QR code) · it is scanned at each entrance.'].filter(Boolean).join('\n')),
      'END:VEVENT');
  });
  out.push('END:VCALENDAR');
  return out.join('\r\n') + '\r\n';
}
