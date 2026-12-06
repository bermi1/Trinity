// "Unable to attend": an optional short note, then the guest confirms. Used on the invitation and under the passes.
import { useEffect, useRef, useState } from 'react';

export default function DeclineForm({ busy, onSend, onBack, intro = 'We are sorry you cannot join us.' }) {
  const [note, setNote] = useState('');
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.focus({ preventScroll: false }); }, []);
  return (
    <form className="g-decline" onSubmit={e => { e.preventDefault(); onSend(note.trim()); }}>
      <p className="g-decline-intro">{intro} <span lang="sw">Pole sana.</span></p>
      <label className="g-label" htmlFor="g-note">A short note for the organisers <span>(optional)</span></label>
      <textarea id="g-note" ref={box} className="g-textarea" rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. I will be on leave that week" />
      <div className="g-actions">
        <button type="submit" className="inv-btn inv-btn-primary g-btn-decline" disabled={busy}>{busy ? 'Sending…' : 'Confirm · I cannot attend'}</button>
        <button type="button" className="inv-btn inv-btn-ghost" onClick={onBack} disabled={busy}>Back</button>
      </div>
    </form>
  );
}
