// The back camera reading QR codes: the phone's own BarcodeDetector when it has one (Android Chrome), else jsQR
// on video frames (iPhone Safari). playsInline + muted keep iPhone from opening the video full screen.
import { useEffect, useRef, useState } from 'react';

export default function Camera({ onCode, paused }) {
  const video = useRef(null), cb = useRef(onCode), pause = useRef(paused);
  const [err, setErr] = useState(''), [ready, setReady] = useState(false);
  cb.current = onCode; pause.current = paused;
  useEffect(() => {
    let stream = null, stop = false, timer = 0, detector = null, jsQR = null, canvas = null;
    const start = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setErr(location.protocol === 'https:' || location.hostname === 'localhost' ? 'This browser cannot use the camera' : 'The camera needs the secure (https) address'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      } catch (e) { setErr(/NotAllowed|Permission/i.test(e && e.name) ? 'Camera blocked · allow the camera for this site in the browser settings' : 'No camera found'); return; }
      if (stop) { stream.getTracks().forEach(t => t.stop()); return; }
      const v = video.current; v.srcObject = stream; v.setAttribute('playsinline', ''); v.muted = true;
      try { await v.play(); } catch (e) { /* iPhone starts it on the next tap */ }
      try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }
      if (!detector) { jsQR = (await import('jsqr')).default; canvas = document.createElement('canvas'); }
      setReady(true);
      tick();
    };
    const tick = async () => {
      if (stop) return;
      const v = video.current;
      if (!pause.current && v && v.readyState >= 2 && v.videoWidth) {
        try {
          let text = '';
          if (detector) { const r = await detector.detect(v); text = r && r[0] ? r[0].rawValue : ''; }
          else {
            // Frames scaled down to ~640 px: fast enough on older phones, still sharp enough for a pass QR.
            const s = Math.min(1, 640 / v.videoWidth), w = Math.round(v.videoWidth * s), h = Math.round(v.videoHeight * s);
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(v, 0, 0, w, h);
            const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            text = r ? r.data : '';
          }
          if (text) cb.current(text);
        } catch (e) { /* a frame that cannot be read: try the next */ }
      }
      timer = setTimeout(tick, detector ? 120 : 180);
    };
    start();
    return () => { stop = true; clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); };
  }, []);
  return (
    <div className="sc-cam">
      <video ref={video} playsInline muted autoPlay />
      {err ? <div className="sc-cam-err"><b>{err}</b><span>Use “Search name or phone” below.</span></div> : <div className={'sc-finder' + (ready ? ' is-ready' : '')} aria-hidden="true"><i /><i /><i /><i /></div>}
      {!err && !ready ? <div className="sc-cam-wait">Starting camera…</div> : null}
    </div>
  );
}
