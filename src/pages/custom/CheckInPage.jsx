import { useEffect, useRef, useState } from 'react';
import { preloadFace, readFace, bestMatch, pack, runLiveness, makeChallenge } from '../../logic/face';
import { getLocation } from '../../logic/attendance';
import { fingerAvailable, setupFinger, checkFinger } from '../../logic/finger';
import { LiveBox } from './AttendancePage';

const FAIL = 'Could not confirm it’s really you. Try again in good light.';
const fmtM = m => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m');

// My check-in: each person registers their own face on their own phone or computer, then checks in and
// out for work with it. The face is compared only with their own registered face; only numbers are stored.
export default function CheckInPage({ v }) {
  const C = v.CHK;
  const video = useRef(null), stream = useRef(null), alive = useRef(true);
  const [cam, setCam] = useState(false), [camErr, setCamErr] = useState('');
  const [consent, setConsent] = useState(false), [busy, setBusy] = useState(''), [note, setNote] = useState(''), [msg, setMsg] = useState(null), [rereg, setRereg] = useState(false);
  const [now, setNow] = useState(new Date());
  const [chal, setChal] = useState(null), [loc, setLoc] = useState(null), [locBusy, setLocBusy] = useState(false);
  const [fpOk, setFpOk] = useState(false);
  const needLoc = !!(C && C.sites.length);
  const locAt = useRef(0);
  // Someone with no face or fingerprint who came to check in is asked to register first; once registered,
  // the check-in carries on by itself ('face' or 'finger'), so they don't have to find the button again.
  const goOn = useRef('');

  useEffect(() => {
    alive.current = true; preloadFace();
    fingerAvailable().then(ok => { if (alive.current) setFpOk(ok); });
    const t = setInterval(() => setNow(new Date()), 15000);
    // Camera already allowed and a face registered: it starts by itself, so checking in is one tap.
    try {
      if (C && C.hasFace && C.status !== 'left' && navigator.permissions) navigator.permissions.query({ name: 'camera' }).then(p => { if (p.state === 'granted' && alive.current && !stream.current) startCam(); }).catch(() => {});
    } catch (e) { /* not supported */ }
    // If location is already allowed, show where the phone is straight away (no prompt).
    try {
      if (navigator.permissions && navigator.geolocation) navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted' && alive.current) findMe(); }).catch(() => {});
    } catch (e) { /* not supported */ }
    return () => { alive.current = false; clearInterval(t); stopCam(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const faceNow = !!(C && C.hasFace), fpNow = C ? C.fingers.length : 0;
  useEffect(() => {
    if (!goOn.current || !C || C.status === 'left') return;
    if (goOn.current === 'face' && faceNow && cam) { goOn.current = ''; checkMe(); }
    else if (goOn.current === 'finger' && fpNow) { goOn.current = ''; fingerMe(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faceNow, fpNow, cam]);
  if (!C) return null;

  // Where the phone is, compared with the office sites: { lat, lng, acc, w: whereIs(...) } or { error }.
  async function findMe(fresh) {
    setLocBusy(true);
    // A position from the last minute is good enough (the phone answers at once instead of waiting for GPS).
    const l = await getLocation(15000, fresh ? 0 : 30000);
    if (!alive.current) return null;
    const r = l.error ? l : Object.assign({}, l, { w: C.where(l) });
    if (!l.error) locAt.current = Date.now();
    setLoc(r); setLocBusy(false);
    return r;
  }
  // Why this place does not allow a check-in on the phone ('' when it does).
  function locProblem(r) {
    if (!needLoc) return '';
    if (!r || r.error) return (r && r.error ? r.error.replace(/\.$/, '') + '. ' : '') + 'Checking in on your phone needs your location, to confirm you are at the office.';
    if (r.w.vague) return 'Your location is too vague (±' + fmtM(r.w.acc) + '), move near a window or outside and turn on GPS (Location), then check again';
    if (!r.w.inside && !C.mayAway) return 'You are ' + fmtM(r.w.dist) + ' from ' + r.w.site + '. Check in when you are at the office (within ' + r.w.r + ' m), or at reception.';
    return '';
  }

  // Shows why a check-in did not go through, and keeps a note of it for the GM (which step, the message, and how far
  // from the office the phone was), so a problem staff run into can be seen and fixed.
  function failed(how, step, error, where) {
    setMsg({ error });
    const ok = where && !where.error;
    try { C.fail({ how, step, msg: error, dist: ok && where.w ? where.w.dist : null, acc: ok ? where.acc : null }); } catch (e) { /* the note is extra */ }
  }

  async function startCam() {
    setCamErr('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } }, audio: false });
      if (!alive.current) { s.getTracks().forEach(t => t.stop()); return; }
      stream.current = s; setCam(true);
    } catch (e) {
      const m = 'Camera not available · ' + (e.message || 'permission denied');
      setCamErr(m);
      if (C.hasFace) { try { C.fail({ how: 'face', step: 'camera', msg: m }); } catch (e2) { /* the note is extra */ } }
    }
  }
  function stopCam() { if (stream.current) stream.current.getTracks().forEach(t => t.stop()); stream.current = null; if (alive.current) setCam(false); }
  const ready = () => !!(video.current && video.current.videoWidth);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // A small photo (240 px wide) kept with the check-in, as on the reception screen.
  function snap() {
    const el = video.current; if (!el || !el.videoWidth) return '';
    const c = document.createElement('canvas'), w = 240, h = Math.round(el.videoHeight / el.videoWidth * w); c.width = w; c.height = h;
    c.getContext('2d').drawImage(el, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.7);
  }

  // Register: three good frames, a moment apart, saved as numbers only.
  async function register() {
    setMsg(null);
    if (!cam || !ready()) { setNote(cam ? 'The camera is still starting. Try again in a moment.' : 'Turn on the camera first'); return; }
    if (!consent) { setNote('Tick the box to agree first'); return; }
    const first = !C.hasFace && !C.fingers.length && C.status !== 'left';
    setBusy('reg'); setNote('Loading face check-in… (first time takes a few seconds)');
    const ds = [];
    try {
      for (let i = 0; i < 12 && ds.length < 3 && alive.current; i++) {
        const f = ready() ? await readFace(video.current) : null;
        if (f && f.score > 0.6) { ds.push(pack(f.d)); setNote('Captured ' + ds.length + ' of 3… keep looking at the camera'); }
        await wait(450);
      }
      if (!alive.current) return;
      if (ds.length < 3) { setNote('Could not see your face clearly. Face the camera in good light and try again.'); return; }
      const m = C.saveMyFace(ds, consent);
      setNote(m || (first ? 'Face registered. Checking you in now…' : 'Saved. You can now check in with your face.'));
      if (!m) { setConsent(false); setRereg(false); if (first) goOn.current = 'face'; }
    } catch (e) { setNote('Face check-in could not start · ' + (e.message || e)); } finally { if (alive.current) setBusy(''); }
  }

  // Where the phone is, for a check-in: the last position if it is under 3 minutes old, else a fresh one.
  // Started at the same time as the face or fingerprint check, so the two waits overlap.
  const whereNow = () => (loc && !loc.error && Date.now() - locAt.current < 180000 ? Promise.resolve(loc) : findMe());
  const placeOf = w => (w && !w.error ? { lat: w.lat, lng: w.lng, acc: w.acc } : null);

  // Check in or out with the face: (1) the face must match the person's own registered face, read quickly
  // and stopping at the first match; (2) one head turn as the screen asks (a photo can't do it); (3) the last
  // frame must still be them. The location is found meanwhile. The whole check gives up after 30 seconds.
  async function checkMe() {
    setMsg(null); setNote('');
    if (!cam || !ready()) { setNote(cam ? 'The camera is still starting. Try again in a moment.' : 'Turn on the camera first'); return; }
    setBusy('chk');
    const end = Date.now() + 30000;
    try {
      const wherePromise = whereNow();
      setNote('Looking at your face…');
      let seen = false, hit = null;
      while (!hit && alive.current && Date.now() < end - 14000) {
        const f = ready() ? await readFace(video.current, true) : null;
        if (f) { seen = true; if (bestMatch(f.d, [C.myFace])) hit = f; }
        if (!hit) await wait(120);
      }
      if (!alive.current) return;
      setNote('');
      if (!hit) { failed('face', 'face', seen ? 'Face did not match. Try again in good light, or use your fingerprint' : 'No face seen. Look straight at the camera in good light and try again'); return; }
      const res = C.liveOn ? await runLiveness(video.current, { challenge: makeChallenge(), alive: () => alive.current && ready() && Date.now() < end, onStep: setChal }) : { ok: true };
      if (!alive.current) return;
      const fin = res.ok && ready() ? await readFace(video.current, true) : null;
      setChal(null);
      if (!res.ok || !fin || !bestMatch(fin.d, [C.myFace])) { failed('face', 'live', FAIL); return; }
      setNote(needLoc ? 'Checking where you are…' : '');
      const where = await wherePromise;
      if (!alive.current) return;
      setNote('');
      const bad = locProblem(where);
      if (bad) { failed('face', 'location', bad, where); return; }
      const m = C.clockMe(snap(), { live: !!C.liveOn, loc: placeOf(where) });
      if (m.error) { failed('face', 'save', m.error, where); return; }
      C.learn(pack(hit.d));
      setMsg(m);
    } catch (e) {
      const m = 'Face check-in could not start · ' + (e.message || e);
      setNote(m);
      try { C.fail({ how: 'face', step: 'start', msg: m }); } catch (e2) { /* the note is extra */ }
    } finally { if (alive.current) { setBusy(''); setChal(null); } }
  }

  // Check in or out with the fingerprint: the phone reads the finger (about a second), the location is found meanwhile.
  async function fingerMe() {
    setMsg(null); setNote('');
    setBusy('fp');
    try {
      const wherePromise = whereNow();
      const r = await checkFinger(C.fingers);
      if (!alive.current) return;
      if (r.error) { failed('finger', 'finger', r.error); return; }
      setNote(needLoc ? 'Checking where you are…' : '');
      const where = await wherePromise;
      if (!alive.current) return;
      setNote('');
      const bad = locProblem(where);
      if (bad) { failed('finger', 'location', bad, where); return; }
      const m = C.clockFinger({ loc: placeOf(where) });
      if (m.error) { failed('finger', 'save', m.error, where); return; }
      setMsg(m);
    } finally { if (alive.current) setBusy(''); }
  }
  async function addFinger() {
    setMsg(null); setNote('');
    const first = !C.hasFace && !C.fingers.length && C.status !== 'left';
    setBusy('fpset');
    const r = await setupFinger(C.me.k, C.me.n, C.email);
    if (!alive.current) return;
    setBusy('');
    if (r.error) { setNote(r.error); return; }
    const m = C.saveFinger(r);
    setNote(m || (first ? 'Fingerprint set up. Checking you in now…' : 'Fingerprint set up. Next time, tap “Check in with fingerprint”.'));
    if (!m && first) goOn.current = 'finger';
  }

  const hasFp = C.fingers.length > 0;
  const needSetup = !C.hasFace && !hasFp;
  const showReg = needSetup || rereg;
  const first = C.me.first;
  return (
    <div className="att ck">
      <header className="att-head">
        <div><small>Mahudhurio · My check-in</small><h1>{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</h1><p>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        <div className="ck-status" role="status">
          <span className="att-av" style={{ background: C.me.c }}>{C.me.i}</span>
          <span><b>{C.me.n}</b><small>{C.status === 'in' ? 'In since ' + C.in + (C.late ? ' · late' : '') : C.status === 'left' ? 'Checked out at ' + C.out : 'Not checked in today'}</small></span>
        </div>
      </header>

      <div className="ck-cam">
        {cam ? <video ref={el => { video.current = el; if (el && stream.current && el.srcObject !== stream.current) { el.srcObject = stream.current; el.play().catch(() => {}); } }} muted playsInline autoPlay aria-label="Your camera" /> : <button type="button" className="att-cambtn ck-camon" onClick={startCam}>Turn on the camera</button>}
        {cam ? <button type="button" className="att-camoff" onClick={stopCam} disabled={!!busy}>Camera off</button> : null}
        {camErr ? <small className="att-err">{camErr}</small> : null}
      </div>

      <LiveBox st={chal} />

      {msg ? <div className={'att-msg' + (msg.error ? ' is-err' : msg.kind === 'out' ? ' is-out' : '')} role="status">{msg.error ? msg.error : msg.kind === 'in' ? <><b>Karibu, {first}!</b> Checked in at {msg.time}{msg.late ? ' · late' : ''}{msg.site ? ' · ' + msg.site : msg.away ? ' · away from the office' : ''}{msg.remind ? <small className="ck-remind">{msg.remind}</small> : null}</> : <><b>Kwaheri, {first}!</b> Checked out at {msg.time} · in since {msg.since}{msg.warn ? <small className="ck-remind ck-warn">{msg.warn}</small> : null}</>}</div> : null}
      {C.status === 'in' && !C.duties.ok ? (
        <div className="att-msg ck-duty" role="status" aria-label="Before you leave">
          <b>Before you leave today</b>
          <span>{C.duties.todo ? '✓' : '✗'} Today's work in My work (to-do list)</span>
          <span>{C.duties.report ? '✓' : '✗'} Daily report sent</span>
          <button type="button" className="att-go" onClick={C.openWork}>Open My work</button>
        </div>
      ) : null}

      {!showReg && C.status !== 'left' ? (
        <div className={'ck-loc' + (locProblem(loc) && loc ? ' is-bad' : loc && !loc.error && (!needLoc || loc.w.inside) ? ' is-ok' : '')} role="status" aria-label="Location">
          <span>
            <b>{!needLoc ? 'Location' : 'Office check-in · ' + C.sites.map(x => x.name).join(', ')}</b>
            <small>{locBusy ? 'Finding your location…' : !loc ? (needLoc ? 'You must be at the office' + (C.mayAway ? ' (you may also check in away; the place is recorded)' : '') + '. Your location is checked when you check in.' : 'No office location is set; your location is recorded if the phone can tell.')
              : loc.error ? loc.error
              : loc.w.vague ? 'Your location is too vague (±' + fmtM(loc.w.acc) + '), move near a window or outside and turn on GPS (Location), then check again'
              : loc.w.inside ? 'You are at ' + loc.w.site + ' · ' + fmtM(loc.w.dist) + ' (±' + fmtM(loc.w.acc) + ')'
              : loc.w.site ? 'You are ' + fmtM(loc.w.dist) + ' from ' + loc.w.site + ' (±' + fmtM(loc.w.acc) + ')' + (C.mayAway ? ' · allowed, recorded as away' : '')
              : 'Location found (±' + fmtM(loc.w.acc) + ')'}</small>
          </span>
          <button type="button" className="att-cancel" disabled={locBusy || !!busy} onClick={() => findMe(true)}>{loc ? 'Check again' : 'Check my location'}</button>
        </div>
      ) : null}

      {showReg ? (
        <section className="ck-card" aria-label="Register my face">
          <h2>{C.hasFace ? 'Re-register my face' : needSetup ? 'Register your face to check in' : 'Register my face'}</h2>
          {needSetup && C.status !== 'left' ? <p className="ck-setup" role="status">You haven't registered your face yet, so you can't check in. Register it once now (a few seconds) and your check-in carries on straight after.{cam ? '' : ' Turn on the camera first.'}</p> : null}
          <p className="att-regnote">Look straight at the camera in good light. Three pictures are read and turned into numbers that describe your face; the pictures themselves are not kept.</p>
          <label className="att-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I agree my face is used for check-in; only numbers are stored, not photos</label>
          <div className="ck-acts">
            <button type="button" className="att-go" disabled={!!busy || !consent} onClick={register}>{busy === 'reg' ? 'Capturing…' : 'Register my face'}</button>
            {C.hasFace || hasFp ? <button type="button" className="att-cancel" disabled={!!busy} onClick={() => { setRereg(false); setNote(''); }}>Cancel</button> : null}
            {fpOk && !hasFp ? <button type="button" className="att-cancel" disabled={!!busy} onClick={addFinger}>{busy === 'fpset' ? 'Touch the sensor…' : 'Use my fingerprint instead'}</button> : null}
          </div>
        </section>
      ) : (
        <section className="ck-card" aria-label="Check in or out">
          {C.status === 'left' ? <p className="ck-done">You checked out today at {C.out}. See you tomorrow!</p> : (
            <div className="ck-ways">
              {hasFp && fpOk ? (
                <button type="button" className={'att-go ck-big ck-fp' + (C.status === 'in' ? ' is-out' : '')} disabled={!!busy} onClick={fingerMe}>
                  {busy === 'fp' ? 'Touch the sensor…' : C.status === 'in' ? 'Check out with fingerprint' : 'Check in with fingerprint'}
                </button>
              ) : null}
              {C.hasFace ? (
                <button type="button" className={'att-go ck-big' + (hasFp && fpOk ? ' ck-alt' : '') + (C.status === 'in' ? ' is-out' : '')} disabled={!!busy} onClick={checkMe}>
                  {busy === 'chk' ? 'Checking…' : C.status === 'in' ? 'Check out with my face' : 'Check in with my face'}
                </button>
              ) : null}
            </div>
          )}
          {C.status !== 'left' && C.hasFace ? <p className="ck-how">Face: look at the camera, then turn your head to the side the screen shows and look straight again (a few seconds). This shows it is really you, not a photo.</p> : null}
          <div className="ck-acts ck-small">
            {fpOk && !hasFp ? <button type="button" className="att-cancel" disabled={!!busy} onClick={addFinger}>{busy === 'fpset' ? 'Touch the sensor…' : 'Set up fingerprint'}</button> : null}
            {hasFp ? <button type="button" className="att-cancel" disabled={!!busy} onClick={() => { const m = C.removeFinger(); setMsg(null); setNote(m || 'Fingerprint removed from check-in.'); }}>Remove fingerprint</button> : null}
            <button type="button" className="att-cancel" disabled={!!busy} onClick={() => { setRereg(true); setMsg(null); setNote(''); }}>{C.hasFace ? 'Re-register my face' : 'Register my face'}</button>
            {C.hasFace ? <button type="button" className="att-cancel" disabled={!!busy} onClick={() => { const m = C.removeMyFace(); setMsg(null); setNote(m || 'Your face was removed. Register again to check in with your face.'); }}>Remove my face</button> : null}
          </div>
        </section>
      )}
      {note ? <p className="att-capmsg" role="status">{note}</p> : null}
    </div>
  );
}
