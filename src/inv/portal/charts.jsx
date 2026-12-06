// Hand-built SVG charts for the portal (no chart library): a donut for the answers, progress bars for check-ins
// and stacked columns for arrivals per 15 minutes.
import { useRef, useState, useEffect } from 'react';
import { n0 } from './model';

// Colours per pass, in the event's palette (passes come from data, so extra ones cycle through the list).
export const PASS_COLORS = ['#14843C', '#B07A3B', '#1C3160', '#3DAE49', '#7A4E2D', '#C9A227'];
export const passColor = (event, kind) => PASS_COLORS[Math.max(0, ((event && event.passes) || []).findIndex(p => p.kind === kind)) % PASS_COLORS.length];

// parts: [{key, value, color, label}]
export function Donut({ parts, total, size = 200, stroke = 26, center, sub }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, sum = total || parts.reduce((a, p) => a + p.value, 0);
  let at = 0;
  return (
    <svg className="pt-donut" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img"
      aria-label={parts.map(p => `${p.label}: ${p.value}`).join(', ')}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(19,38,26,.07)" strokeWidth={stroke} />
      {sum > 0 && parts.filter(p => p.value > 0).map(p => {
        const len = (p.value / sum) * c, gap = parts.filter(x => x.value > 0).length > 1 ? Math.min(3, len / 3) : 0;
        const el = <circle key={p.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={stroke}
          strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-at} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
        at += len; return el;
      })}
      <text x="50%" y="48%" textAnchor="middle" className="pt-donut-big">{center}</text>
      <text x="50%" y="62%" textAnchor="middle" className="pt-donut-sub">{sub}</text>
    </svg>
  );
}

export function Bar({ value, max, color = 'var(--inv-green)', label, thick = false }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={'pt-bar' + (thick ? ' is-thick' : '')} role="progressbar" aria-valuemin={0} aria-valuemax={max || 0} aria-valuenow={value} aria-label={label}>
      <span style={{ width: w + '%', background: color }} />
    </div>
  );
}

// Arrivals: columns per 15 minutes, stacked by pass. data from model.arrivals().
// Columns widen to fill the card (measured), and the chart scrolls inside the card only when a long day has
// too many 15-minute slots for a phone.
function useWidth() {
  const ref = useRef(null), [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const f = () => setW(el.clientWidth || 0); f();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }
    const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function Arrivals({ data, event, colorOf }) {
  const [ref, width] = useWidth();
  const { buckets, kinds, max } = data;
  if (!buckets.length) return null;
  const H = 220, padL = 34, padB = 26, padT = 10, n = buckets.length;
  const slot = Math.max(22, Math.min(96, ((width || 640) - padL - 16) / n)), gap = Math.max(4, Math.round(slot * .22)), bw = slot - gap;
  const W = Math.max(280, padL + 6 + n * slot + 4);
  const step = [1, 2, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 500].find(s => s * 4 >= max) || Math.ceil(max / 4), top = step * 4, y = v => padT + (H - padT - padB) * (1 - v / top);
  const ticks = [0, top / 4, top / 2, (3 * top) / 4, top];
  const every = Math.ceil(n / Math.max(4, Math.floor((width || 640) / 64))); // keep the time labels readable on long days
  return (
    <div className="pt-arrivals-scroll" ref={ref}>
      <svg className="pt-arrivals" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img"
        aria-label={'Arrivals per 15 minutes: ' + buckets.filter(b => b.n).map(b => `${b.t} ${b.n}`).join(', ')}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke="rgba(19,38,26,.08)" />
            <text x={padL - 6} y={y(t) + 3.5} textAnchor="end" className="pt-axis">{n0(t)}</text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const x = padL + 6 + i * slot + gap / 2;
          let base = 0;
          return (
            <g key={b.t}>
              <title>{b.t + ' · ' + b.n + ' arrived'}</title>
              {kinds.map(k => {
                const v = b.byKind[k] || 0; if (!v) return null;
                const y0 = y(base), y1 = y(base + v); base += v;
                return <rect key={k} x={x} y={y1} width={bw} height={Math.max(1, y0 - y1)} rx={3} fill={colorOf(k)} />;
              })}
              {i % every === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" className="pt-axis">{b.t}</text>}
            </g>
          );
        })}
      </svg>
      {kinds.length > 1 && <div className="pt-legend">{kinds.map(k => <span key={k}><i style={{ background: colorOf(k) }} />{((event.passes || []).find(p => p.kind === k) || {}).label || k}</span>)}</div>}
    </div>
  );
}

// A wooden plank heading, like the sign.
export function Plank({ children, id }) { return <h2 id={id} className="pt-plank inv-wood">{children}</h2>; }
