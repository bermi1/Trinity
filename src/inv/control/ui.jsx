// Small shared pieces of TMS Event Control: dialogs, confirmations, figures, notices.
import { useCallback, useEffect, useRef, useState } from 'react';

export function Modal({ title, onClose, children, wide = false, foot = null }) {
  const box = useRef(null);
  useEffect(() => {
    const k = e => { if (e.key === 'Escape' && onClose) onClose(); };
    document.addEventListener('keydown', k);
    const f = box.current && box.current.querySelector('input, textarea, select, button:not(.ec-x)'); if (f) f.focus();
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="ec-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={'ec-modal-box' + (wide ? ' is-wide' : '')} ref={box}>
        <header><h2>{title}</h2>{onClose ? <button type="button" className="ec-x" aria-label="Close" onClick={onClose}>×</button> : null}</header>
        <div className="ec-modal-body">{children}</div>
        {foot ? <footer>{foot}</footer> : null}
      </div>
    </div>
  );
}

// A confirmation that says exactly what will happen. Use: const [ask, el] = useConfirm(); if (await ask({...})) …
export function useConfirm() {
  const [q, setQ] = useState(null);
  const ask = useCallback(o => new Promise(res => setQ(Object.assign({ ok: 'Yes', cancel: 'Cancel' }, o, { res }))), []);
  const done = v => { const r = q.res; setQ(null); r(v); };
  const el = q ? (
    <Modal title={q.title} onClose={() => done(false)} foot={<><button type="button" className="ec-btn" onClick={() => done(false)}>{q.cancel}</button><button type="button" className={'ec-btn ' + (q.danger ? 'is-danger' : 'is-primary')} onClick={() => done(true)}>{q.ok}</button></>}>
      {typeof q.body === 'string' ? <p>{q.body}</p> : q.body}
    </Modal>
  ) : null;
  return [ask, el];
}

export function Kpi({ n, label, sub, tone = '' }) {
  return <div className={'ec-kpi' + (tone ? ' is-' + tone : '')}><b>{n == null ? '–' : Number(n).toLocaleString('en-GB')}</b><span>{label}</span>{sub ? <small>{sub}</small> : null}</div>;
}

export function Note({ tone = 'info', children, role }) {
  return <div className={'ec-note is-' + tone} role={role || (tone === 'bad' ? 'alert' : 'status')}>{children}</div>;
}

export function Toggle({ on, onChange, label, sub, disabled }) {
  return (
    <label className="ec-toggle">
      <input type="checkbox" role="switch" checked={!!on} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span className="ec-toggle-ui" aria-hidden="true" />
      <span><b>{label}</b>{sub ? <small>{sub}</small> : null}</span>
    </label>
  );
}

// Asks the browser to save a file the page made.
export function saveBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (er) { ok = false; } x.remove(); return ok;
  }
}
