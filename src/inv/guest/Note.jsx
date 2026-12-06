// A short message card: loading, a wrong link, no connection, reservations closed.
import { useHeading } from './useHeading';

export default function Note({ title, sub, action, busy = false }) {
  const h = useHeading(!busy);
  return (
    <section className="inv-card g-card g-note" role={busy ? 'status' : undefined} aria-live={busy ? 'polite' : undefined}>
      {busy && <span className="g-spinner" aria-hidden="true" />}
      <h1 ref={h} tabIndex={-1} className="inv-display g-note-title">{title}</h1>
      {sub && <p className="g-note-sub">{sub}</p>}
      {action && <button type="button" className="inv-btn inv-btn-primary g-btn-wide" onClick={action.onClick}>{action.label}</button>}
    </section>
  );
}
