// Staff attendance: people check in when they arrive and check out when they leave. Only the person
// themselves can check in or out: always by their own face, matched against the face they registered
// themselves (on My check-in, or in front of the reception camera). Nobody checks in for someone else.
// One record per person per day: { id, k, date, in, out, inPhoto, outPhoto, how, live, site, dist, acc, lat, lng, away }
// (and for the check-out: howOut, liveOut, outSite, outDist, outAcc, outLat, outLng, outAway).
// Every face check-in passes a liveness challenge first (turn the head, see face.js), so a photo or a
// video of a colleague does not work; on their own phone, people must also be at an office site
// (company.sites), unless Management/the GM allowed them to check in away (company.awayOk, field staff).
import { dayKey } from './seed';
import { distance } from './face';

export const LATE_AFTER = '08:30';
export const SITE_R = 150;        // default office radius, metres
export const MAX_ACC = 1000;      // a GPS fix vaguer than this is refused
export const ACC_CREDIT = 1000;   // at most this much of the reported GPS error is given the benefit of the doubt (indoor phones are vague)

// Distance in metres between two { lat, lng } points (haversine).
export function haversine(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
const okLoc = l => !!l && isFinite(+l.lat) && isFinite(+l.lng) && Math.abs(+l.lat) <= 90 && Math.abs(+l.lng) <= 180;
// Where a phone is ({ lat, lng, acc } in metres) compared with the office sites ({ name, lat, lng, r }):
// the nearest site, how far, and whether that counts as inside. The GPS error is given the benefit of
// the doubt (inside if distance - accuracy <= radius), but a fix vaguer than MAX_ACC is not used.
export function whereIs(loc, sites) {
  if (!okLoc(loc)) return { known: false, inside: false, vague: false, site: null, dist: null, acc: null };
  const acc = Math.max(0, Math.round(+loc.acc || 0));
  const list = (sites || []).filter(okLoc);
  let near = null;
  list.forEach(s => { const d = haversine({ lat: +loc.lat, lng: +loc.lng }, { lat: +s.lat, lng: +s.lng }); if (!near || d - (s.r || SITE_R) < near.d - (near.s.r || SITE_R)) near = { s, d }; });
  const vague = acc > MAX_ACC, dist = near ? Math.round(near.d) : null;
  return { known: true, vague, acc, site: near ? near.s.name || 'Office' : null, r: near ? near.s.r || SITE_R : null, dist,
    inside: !!near && !vague && near.d - Math.min(acc, ACC_CREDIT) <= (near.s.r || SITE_R), lat: +(+loc.lat).toFixed(5), lng: +(+loc.lng).toFixed(5) };
}
const fmtM = m => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m');
export const mapLink = (lat, lng) => 'https://www.google.com/maps?q=' + lat + ',' + lng;

export const attendanceMethods = {
  canSeeAttendance() { return ['ceo', 'gm', 'pa'].includes(this.state.role || 'ceo'); },
  canRunKiosk() { return ['reception', 'ceo', 'gm', 'pa'].includes(this.state.role || 'ceo'); },
  // Each person registers their own face (with consent): up to five descriptors, numbers only. Nobody
  // registers a face for someone else, so nobody can check in as someone else. Management and the GM may
  // remove a person's face (for example when it no longer matches), so the person registers again.
  canRegisterFaces() { return false; },
  canResetFaces() { return ['ceo', 'gm'].includes(this.state.role || 'ceo'); },
  saveFace(k, descriptors, consent) {
    const own = !!k && k === this.me().k;
    if (!own) return 'Each person registers their own face, signed in to their own account';
    if (!consent) return own ? 'Tick the box to agree to face check-in first' : 'Confirm the person has agreed to face check-in';
    if (!descriptors || !descriptors.length) return 'No face captured';
    const rec = { k, ds: descriptors.slice(0, 5), at: dayKey(0), by: this.me().k, consent: true };
    // A fingerprint already set up on the person's phone stays.
    this.setState(x => { const was = (x.faces || []).find(f => f.k === k); return { faces: [...(x.faces || []).filter(f => f.k !== k), Object.assign(rec, was && was.fp ? { fp: was.fp } : {})] }; });
    this.log('user', 'purple', 'Face registered · ' + this.av(k).n, own ? 'Registered and agreed by ' + this.me().n + ' on their own device' : 'Consent recorded by ' + this.me().n);
    this.toast(own ? 'Your face is registered' : 'Face registered · ' + this.av(k).first);
    return '';
  },
  // A check-in or check-out that did not go through on someone's own phone: who, when, which step stopped it and the
  // message they saw (plus how far from the office and how sure the GPS was, when known). Only successful check-ins were
  // stored before, so when staff said "check-in doesn't work" nobody could see why. The GM sees today's on Staff attendance.
  noteCheckFail(info) {
    const me = this.me(), k = me && me.k;
    if (!k || !info || !info.msg) return;
    const num = v => (v == null || v === '' || isNaN(+v) ? null : Math.round(+v));
    const rec = { id: 'CF' + Date.now().toString(36) + k, k, date: dayKey(0), time: this.now(), how: info.how === 'finger' ? 'finger' : 'face',
      step: String(info.step || 'other').slice(0, 20), msg: String(info.msg).slice(0, 240), dist: num(info.dist), acc: num(info.acc) };
    this.setState(x => ({ checkFails: [rec, ...(x.checkFails || [])].slice(0, 300) }));
  },
  // After a confident match at check-in, the fresh reading is kept too (up to 5, the registered ones first),
  // so the face is recognised quicker and in more kinds of light next time.
  learnFace(k, d) {
    const rec = (this.state.faces || []).find(f => f.k === k);
    if (!rec || !d || !(rec.ds || []).length) return;
    const near = Math.min(...rec.ds.map(x => distance(d, x)));
    if (near < 0.2 || near > 0.4) return;   // nothing new, or not sure enough to learn from
    const ds = [...rec.ds.slice(0, 3), ...rec.ds.slice(3).slice(-1), d].slice(0, 5);
    this.setState(x => ({ faces: (x.faces || []).map(f => (f.k === k ? Object.assign({}, f, { ds }) : f)) }));
  },
  // Fingerprint (or the phone's own face unlock): set up on the person's own phone, signed in as themselves.
  // The phone checks the finger; the app only keeps the id of the key the phone made (no fingerprint leaves it).
  saveFinger(k, cred) {
    if (!(k && k === this.me().k)) return 'Each person sets up their own fingerprint, on their own phone';
    if (!cred || !cred.id) return 'Fingerprint not set up';
    this.setState(x => {
      const was = (x.faces || []).find(f => f.k === k);
      const fp = [...((was && was.fp) || []).filter(c => c.id !== cred.id), { id: cred.id, at: dayKey(0), dev: cred.dev || '' }].slice(-3);
      return { faces: [...(x.faces || []).filter(f => f.k !== k), Object.assign({ k }, was || {}, { fp })] };
    });
    this.log('user', 'purple', 'Fingerprint set up · ' + this.av(k).n, 'On their own phone');
    this.toast('Fingerprint set up · you can now check in with it');
    return '';
  },
  removeFinger(k) {
    if (!(k && k === this.me().k) && !this.canResetFaces()) return 'Not allowed';
    this.setState(x => ({ faces: (x.faces || []).flatMap(f => (f.k !== k ? [f] : (f.ds || []).length ? [Object.assign({}, f, { fp: [] })] : [])) }));
    this.toast('Fingerprint removed · ' + this.av(k).first);
    return '';
  },
  removeFace(k) {
    if (!(k && k === this.me().k) && !this.canResetFaces()) return 'Not allowed';
    // Only the face goes; a fingerprint set up on the person's phone stays.
    this.setState(x => ({ faces: (x.faces || []).flatMap(f => (f.k !== k ? [f] : f.fp && f.fp.length ? [{ k, fp: f.fp }] : [])) }));
    this.toast('Face removed · ' + this.av(k).first);
    return '';
  },
  // Office sites and who may check in away: Management and the GM set them.
  canSetSites() { return this.isAdmin() || ['ceo', 'gm'].includes(this.state.role || 'ceo'); },
  officeSites() { return ((this.state.company || {}).sites || []).filter(okLoc); },
  mayBeAway(k) { return !!((this.state.company || {}).awayOk || {})[k]; },
  saveSite(i, site) {
    if (!this.canSetSites()) return 'Only Management or the GM set the office location';
    const name = String((site && site.name) || '').trim().slice(0, 60) || 'Office', lat = +(site && site.lat), lng = +(site && site.lng), r = Math.round(+(site && site.r) || SITE_R);
    if (!okLoc({ lat, lng }) || (site.lat === '' || site.lng === '')) return 'Enter a valid latitude and longitude';
    if (r < 20 || r > 5000) return 'Radius: between 20 and 5000 metres';
    const list = ((this.state.company || {}).sites || []).slice(), rec = { name, lat: +lat.toFixed(6), lng: +lng.toFixed(6), r };
    if (i == null || i < 0 || i >= list.length) list.push(rec); else list[i] = rec;
    this.setCompany({ sites: list });
    this.toast('Office location saved · ' + name + ' (' + r + ' m)');
    return '';
  },
  removeSite(i) {
    if (!this.canSetSites()) return 'Not allowed';
    const list = ((this.state.company || {}).sites || []).filter((x, j) => j !== i);
    this.setCompany({ sites: list });
    this.toast(list.length ? 'Office location removed' : 'No office location: check-in works from anywhere');
    return '';
  },
  setAwayOk(k, on) {
    if (!this.canSetSites()) return 'Not allowed';
    this.setCompany({ awayOk: Object.assign({}, (this.state.company || {}).awayOk || {}, { [k]: !!on }) });
    this.toast(this.av(k).first + (on ? ' may check in away from the office' : ' checks in at the office only'));
    return '';
  },
  attendanceOf(k, date) { return (this.state.attendance || []).find(a => a.k === k && a.date === (date || dayKey(0))) || null; },
  // Check in or out, only after a face matched that person's own registered face (opts.face) AND the
  // liveness challenge passed (opts.live):
  //  · on their own device (My check-in), signed in as themselves: how 'face-self'; when office sites
  //    are set, opts.loc ({ lat, lng, acc }) must be within one, unless the person may check in away;
  //  · on the reception screen, recognised by the camera: how 'face-kiosk' (opts.loc optional).
  // There is no way to tap someone's name and check them in.
  // The head-turn (liveness) step is on unless Management switched it off in Company setup / Staff attendance.
  liveOn() { return ((this.state.company || {}).liveCheck) !== false; },
  setLiveOn(on) {
    if (!this.canSetSites()) return 'Only Management or the GM changes this';
    this.setCompany({ liveCheck: !!on });
    this.toast(on ? 'Head-turn check on' : 'Head-turn check off · face match and location still apply');
    this.log('clock', on ? 'green' : 'amber', 'Check-in head-turn check ' + (on ? 'on' : 'off'), 'By ' + this.me().n);
    return '';
  },
  // What a person must do before checking out: something on today's to-do list / work (an item added or done
  // today, or a task finished today) and today's daily report sent. Management (Thadeo) is not held to it.
  dayDuties(k, date) {
    date = date || dayKey(0);
    const s = this.state, role = Object.keys(this.ROLES || {}).find(r => this.ROLES[r] && this.ROLES[r].k === k);
    if (role === 'ceo') return { ok: true, todo: true, report: true, missing: [] };
    const todo = (s.todos || []).some(i => i.k === k && (i.d === date || i.doneOn === date))
      || (s.tasks || []).some(t => t.who === k && t.st === 'done' && t.doneOn === date);
    const report = (s.reports || []).some(r => r.by === k && r.at === date && r.kind === 'daily');
    const missing = [...(todo ? [] : ['add what you worked on today to My work (your to-do list)']), ...(report ? [] : ['send your daily report'])];
    return { ok: !missing.length, todo, report, missing };
  },
  clock(k, photo, opts) {
    const o = opts || {};
    // A fingerprint confirmed by the person's own phone counts like their face (no head turn needed: a photo can't fake it).
    const finger = o.finger === true && !!k && k === this.me().k;
    const o2 = finger ? Object.assign({}, o, { face: true, live: true }) : o;
    const face = o2.face === true, live = o2.live === true || !this.liveOn(), self = !!k && k === this.me().k && face, kiosk = face && !self && !finger && this.canRunKiosk();
    const how = finger ? 'finger-self' : self ? 'face-self' : 'face-kiosk';
    if (!face) return { error: 'Check in with your own face: My check-in on your phone, or the camera at reception' };
    if (!self && !kiosk) return { error: 'You can only check yourself in' };
    if (!live) return { error: 'Could not confirm it’s really you. Try again in good light.' };
    if (!(this.state.staff || []).some(p => p.k === k) && !Object.values(this.ROLES).some(r => r.k === k) && !(this.people || {})[k]) return { error: 'Not on the staff list' };
    const sites = this.officeSites(), w = whereIs(o.loc, sites);
    let away = false;
    if (self && sites.length) {
      if (!w.known) return { error: 'Turn on location: checking in on your phone needs to know you are at the office' };
      if (w.vague) return { error: 'Your location is too vague (±' + fmtM(w.acc) + '), move near a window or outside and turn on GPS (Location), then check again' };
      if (!w.inside) {
        if (!this.mayBeAway(k)) return { error: 'You are ' + fmtM(w.dist) + ' from ' + w.site + '. Check in when you are at the office (within ' + w.r + ' m), or at reception' };
        away = true;
      }
    }
    const place = w.known ? { site: w.inside ? w.site : '', dist: w.dist, acc: w.acc, lat: w.lat, lng: w.lng } : { site: '', dist: null, acc: null, lat: null, lng: null };
    const date = dayKey(0), time = this.now(), cur = this.attendanceOf(k, date), name = this.av(k).n;
    if (cur && cur.out) return { error: name + ' already checked out today at ' + cur.out };
    if (!cur) {
      const rec = Object.assign({ id: 'AT' + date.replace(/-/g, '') + k, k, date, in: time, out: '', inPhoto: photo || '', outPhoto: '', how, live: o2.live === true }, place, { away });
      this.setState(x => ({ attendance: [rec, ...(x.attendance || [])].slice(0, 3000) }));
      const late = time > LATE_AFTER;
      if (late && this.ROLES.gm && this.ROLES.gm.k !== k) this.notify({ to: this.ROLES.gm.k, ic: 'clock', t: 'Late arrival · ' + name, s: 'Checked in at ' + time, go: 'team' });
      if (away && this.ROLES.gm && this.ROLES.gm.k !== k) this.notify({ to: this.ROLES.gm.k, ic: 'mapPin', t: 'Checked in away · ' + name, s: time + ' · ' + fmtM(w.dist) + ' from ' + w.site, go: 'attendance' });
      return { kind: 'in', time, name, late, away, site: place.site, remind: 'Remember: put today\'s work in your to-do list (My work) and send your daily report before you leave.' };
    }
    // Check-out is never blocked: what is missing (today's to-do list, the daily report) is shown to the person
    // and kept on the record, so their manager sees it too.
    const duty = this.dayDuties(k, date);
    const out = { out: time, outPhoto: photo || '', howOut: how, liveOut: true, outMissing: duty.ok ? [] : [...(duty.todo ? [] : ['todo']), ...(duty.report ? [] : ['report'])], outSite: place.site, outDist: place.dist, outAcc: place.acc, outLat: place.lat, outLng: place.lng, outAway: away };
    this.setState(x => ({ attendance: (x.attendance || []).map(a => (a.id === cur.id ? Object.assign({}, a, out) : a)) }));
    const warn = duty.ok ? '' : !duty.todo && !duty.report ? 'You haven\'t submitted your daily report, and nothing is in your to-do list for today.'
      : !duty.report ? 'You haven\'t submitted your daily report for today.' : 'Nothing is in your to-do list for today (My work).';
    return { kind: 'out', time, name, since: cur.in, away, site: place.site, warn, duties: duty };
  }
};

const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
const dur = (a, b) => { const d = Math.max(0, mins(b) - mins(a)); return Math.floor(d / 60) + 'h ' + String(d % 60).padStart(2, '0') + 'm'; };

export function attendanceVals(s) {
  const kiosk = this.canRunKiosk(), see = this.canSeeAttendance();
  if (!kiosk && !see) return { ATT: null };
  const today = dayKey(0), recs = (s.attendance || []).filter(a => a.date === today);
  const people = [...new Map([...(s.staff || []).map(p => p.k), ...['ceo', 'gm'].map(r => this.ROLES[r] && this.ROLES[r].k)].filter(Boolean).map(k => [k, k])).keys()]
    .map(k => { const a = this.av(k), r = recs.find(x => x.k === k); return { k, n: a.n, first: a.first, i: a.i, c: a.c, ph: a.ph, st: !r ? 'out' : r.out ? 'left' : 'in', in: r ? r.in : '', out: r ? r.out : '', late: !!r && r.in > LATE_AFTER, hours: r ? dur(r.in, r.out || this.now()) : '', inPhoto: r ? r.inPhoto : '', outPhoto: r ? r.outPhoto : '',
      away: !!r && !!(r.away || r.outAway), mayAway: this.mayBeAway(k) }; })
    .sort((a, b) => a.n.localeCompare(b.n));
  const ev = (r, kind) => { const out = kind === 'out', how = out ? r.howOut : r.how;
    const lat = out ? r.outLat : r.lat, lng = out ? r.outLng : r.lng, site = out ? r.outSite : r.site, away = !!(out ? r.outAway : r.away), dist = out ? r.outDist : r.dist, acc = out ? r.outAcc : r.acc;
    const has = lat != null && lng != null && lat !== '' && lng !== '';
    return { k: r.k, t: out ? r.out : r.in, kind, photo: out ? r.outPhoto : r.inPhoto, how: how === 'face-kiosk' ? 'Reception' : how === 'face-self' ? 'Own phone' : how === 'finger-self' ? 'Fingerprint' : '', live: !!(out ? r.liveOut : r.live), away,
      place: site ? site + (dist != null ? ' · ' + fmtM(dist) : '') : has ? (away ? 'away · ' : '') + lat + ',' + lng : '', acc: acc != null ? acc : null, map: has ? mapLink(lat, lng) : '' }; };
  const feed = recs.flatMap(r => [ev(r, 'in'), ...(r.out ? [ev(r, 'out')] : [])])
    .sort((a, b) => b.t.localeCompare(a.t)).map(e => Object.assign(e, { n: this.av(e.k).n, late: e.kind === 'in' && e.t > LATE_AFTER }));
  const STEP = { camera: 'Camera', face: 'Face not matched', live: 'Head turn', location: 'Location', finger: 'Fingerprint', save: 'Not allowed', start: 'Face check-in did not start' };
  const fails = see ? (s.checkFails || []).filter(f => f.date === today).map(f => ({ id: f.id, k: f.k, n: this.av(f.k).n, time: f.time, how: f.how === 'finger' ? 'Fingerprint' : 'Face',
    step: STEP[f.step] || 'Other', msg: f.msg, place: f.dist != null ? fmtM(f.dist) + ' from the office' + (f.acc != null ? ' (±' + fmtM(f.acc) + ')' : '') : '' })).sort((a, b) => b.time.localeCompare(a.time)) : [];
  const ready = new Set((s.faces || []).filter(f => (f.ds || []).length || (f.fp || []).length).map(f => f.k));
  const notSetUp = see ? people.filter(p => !ready.has(p.k)).map(p => p.n) : [];
  return { ATT: { liveOn: this.liveOn(), kiosk, see, today, people, feed, lateAfter: LATE_AFTER, fails, notSetUp,
    counts: { in: people.filter(p => p.st === 'in').length, left: people.filter(p => p.st === 'left').length, out: people.filter(p => p.st === 'out').length, late: people.filter(p => p.late).length, away: people.filter(p => p.away).length },
    clock: (k, photo, o) => this.clock(k, photo, Object.assign({}, o || {}, { face: true })),
    SITES: see && this.canSetSites() ? this.siteVals() : null,
    faces: (s.faces || []).filter(f => (f.ds || []).length && people.some(p => p.k === f.k)), canFaces: this.canResetFaces(),
    saveFace: (k, ds, consent) => this.saveFace(k, ds, consent), removeFace: k => this.removeFace(k),
    statusOf: k => { const p = people.find(x => x.k === k); return p ? p.st : 'out'; }, sinceOf: k => { const p = people.find(x => x.k === k); return p ? p.in : ''; } } };
}

// My check-in: every signed-in person registers their own face and checks themselves in and out with it.
export function myCheckinVals(s) {
  const me = this.me(), k = me && me.k;
  if (!k) return { CHK: null };
  const a = this.av(k), r = (s.attendance || []).find(x => x.k === k && x.date === dayKey(0)) || null;
  const myFace = (s.faces || []).find(f => f.k === k) || null;
  return { CHK: { liveOn: this.liveOn(), me: { k, n: a.n, first: a.first, i: a.i, c: a.c }, hasFace: !!(myFace && (myFace.ds || []).length), myFace,
    fingers: (myFace && myFace.fp) || [], saveFinger: cred => this.saveFinger(k, cred), removeFinger: () => this.removeFinger(k),
    learn: d => this.learnFace(k, d), email: s.email || '',
    clockFinger: o => this.clock(k, '', Object.assign({}, o || {}, { finger: true })),
    status: !r ? 'out' : r.out ? 'left' : 'in', in: r ? r.in : '', out: r ? r.out : '', late: !!r && r.in > LATE_AFTER, lateAfter: LATE_AFTER,
    saveMyFace: (ds, consent) => this.saveFace(k, ds, consent), removeMyFace: () => this.removeFace(k),
    sites: this.officeSites().map(x => ({ name: x.name, r: x.r || SITE_R })), mayAway: this.mayBeAway(k),
    where: loc => whereIs(loc, this.officeSites()),
    duties: this.dayDuties(k), openWork: () => this.go('today'),
    fail: info => this.noteCheckFail(info),
    clockMe: (photo, o) => this.clock(k, photo, Object.assign({}, o || {}, { face: true })) } };
}

// Office locations (for Company setup and the Staff attendance page): the sites, and who may check in away.
export function siteVals() {
  const s = this.state, list = ((s.company || {}).sites || []);
  const keys = [...new Set([...(s.staff || []).map(p => p.k), ...['ceo', 'gm'].map(r => this.ROLES[r] && this.ROLES[r].k)].filter(Boolean))];
  return { can: this.canSetSites(), defR: SITE_R, liveOn: this.liveOn(), setLive: on => this.setLiveOn(on),
    sites: list.map((x, i) => ({ i, name: x.name, lat: x.lat, lng: x.lng, r: x.r || SITE_R, map: mapLink(x.lat, x.lng), remove: () => this.removeSite(i), save: v => this.saveSite(i, v) })),
    add: v => this.saveSite(null, v),
    people: keys.map(k => ({ k, n: this.av(k).n, away: this.mayBeAway(k), set: on => this.setAwayOk(k, on) })).sort((a, b) => a.n.localeCompare(b.n)) };
}
attendanceMethods.siteVals = siteVals;

// Plain-English reasons for a failed position request (GeolocationPositionError codes 1, 2, 3).
export function locationError(e) {
  const c = e && e.code;
  if (c === 1) return 'Location is blocked: allow location for this site in your browser settings (tap the lock icon by the address), then try again';
  if (c === 2) return 'Your phone could not find its location: turn on Location (GPS) in your phone settings, or move near a window or outside, then try again';
  if (c === 3) return 'Finding your location took too long: turn on Location (GPS), move near a window or outside, then try again';
  return 'Could not get your location: turn on Location, allow it for this site and try again';
}
const askOnce = (g, opt) => new Promise(res => {
  try { g.getCurrentPosition(p => res({ p }), e => res({ e: e || {} }), opt); } catch (e) { res({ e: {} }); }
});
// The phone's position, once: { lat, lng, acc } or { error }. Never throws. Tries high accuracy (GPS) first;
// on a timeout or "unavailable" it retries once with low accuracy (Wi-Fi / mobile network), which works
// indoors. A permission refusal is not retried. A reading up to 30 s old is accepted by default.
export async function getLocation(timeout = 15000, maxAge = 30000) {
  const g = typeof navigator !== 'undefined' && navigator.geolocation;
  if (!g) return { error: 'This device cannot tell its location: use a phone or browser that supports location' };
  let r = await askOnce(g, { enableHighAccuracy: true, timeout, maximumAge: maxAge });
  if (r.e && r.e.code !== 1) r = await askOnce(g, { enableHighAccuracy: false, timeout, maximumAge: Math.max(maxAge, 30000) });
  if (r.e) return { error: locationError(r.e) };
  const c = r.p.coords;
  return { lat: c.latitude, lng: c.longitude, acc: Math.round(c.accuracy || 0) };
}
