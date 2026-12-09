// The CRDB NI MIMI look, shared by the guest page, the passes, the client portal and TMS Event Control:
// the wooden sign on chains, the four flags (Tanzania, Burundi, DR Congo, UAE), the savanna backdrop and the
// green pattern, CRDB green, and the Trinity Mark credit. Artwork from the event's artwork presentation.
import './theme.css';

export const ART = {
  sign: '/inv/crdb/sign.webp',         // CRDB logo + "CRDB NI MIMI" wooden sign on chains (transparent background)
  hero: '/inv/crdb/hero.webp',         // elephant, acacia, Kilimanjaro (2400 wide)
  heroSm: '/inv/crdb/hero-sm.webp',    // same, 1200 wide (phones)
  banner: '/inv/crdb/banner.webp',     // misty savanna with the sign and the jacketed building
  pattern: '/inv/crdb/pattern.webp',   // CRDB green with the X pattern
  logoWhite: '/inv/crdb/logo-white.png',
  whatsapp: '/inv/crdb/whatsapp-header.jpg'  // WhatsApp template header (1200×628)
};

// Colours (also CSS variables in theme.css).
export const C = { green: '#14843C', bright: '#3DAE49', deep: '#0B4F24', forest: '#0E3B22', wood: '#7A4E2D', woodDark: '#4A2E19', sand: '#E9DFC8', cream: '#F7F3E8', ink: '#13261A', navy: '#1C3160', gold: '#C9A227' };

// The four flags as small SVGs (no image files).
function Tanzania() {
  return (<svg viewBox="0 0 72 48" aria-hidden="true"><path d="M0 0h72v48H0z" fill="#1EB53A" /><path d="M72 0v48H0z" fill="#00A3DD" /><path d="M0 48 72 0" stroke="#FCD116" strokeWidth="19" /><path d="M0 48 72 0" stroke="#000" strokeWidth="12" /></svg>);
}
function Burundi() {
  const star = (x, y) => <path transform={`translate(${x} ${y}) scale(.9)`} d="M0-4 1.2-1.2 4-1.2 1.8.6 2.6 3.4 0 1.8-2.6 3.4-1.8.6-4-1.2-1.2-1.2z" fill="#CE1126" stroke="#1EB53A" strokeWidth=".7" />;
  return (<svg viewBox="0 0 72 48" aria-hidden="true"><path d="M0 0h72v48H0z" fill="#1EB53A" /><path d="M0 0l36 24L72 0zM0 48l36-24 36 24z" fill="#CE1126" /><path d="M0 0l72 48M72 0 0 48" stroke="#fff" strokeWidth="7" /><circle cx="36" cy="24" r="11" fill="#fff" />{star(36, 18.5)}{star(31, 27.5)}{star(41, 27.5)}</svg>);
}
function Congo() {
  return (<svg viewBox="0 0 72 48" aria-hidden="true"><path d="M0 0h72v48H0z" fill="#007FFF" /><path d="M-2 50 74-2" stroke="#F7D618" strokeWidth="17" /><path d="M-2 50 74-2" stroke="#CE1021" strokeWidth="11" /><path transform="translate(13 11) scale(1.9)" d="M0-4 1.2-1.2 4-1.2 1.8.6 2.6 3.4 0 1.8-2.6 3.4-1.8.6-4-1.2-1.2-1.2z" fill="#F7D618" /></svg>);
}
function Emirates() {
  return (<svg viewBox="0 0 72 48" aria-hidden="true"><path d="M0 0h72v16H0z" fill="#00732F" /><path d="M0 16h72v16H0z" fill="#fff" /><path d="M0 32h72v16H0z" fill="#000" /><path d="M0 0h19v48H0z" fill="#FF0000" /></svg>);
}
const FLAGS = [['Tanzania', Tanzania], ['Burundi', Burundi], ['DR Congo', Congo], ['United Arab Emirates', Emirates]];

// The client asked for no flags: Flags renders nothing (kept so the pages that place it need no change).
export function Flags() { return null; }
export function FlagsRow({ size = 30, className = '' }) {
  return (
    <div className={'inv-flags ' + className} role="img" aria-label="Tanzania · Burundi · DR Congo · United Arab Emirates" style={{ '--flag': size + 'px' }}>
      {FLAGS.map(([n, F]) => <span key={n} className="inv-flag" title={n}><F /></span>)}
    </div>
  );
}

// The wooden sign hanging on its chains (with the CRDB logo above), as in the event artwork.
export function Sign({ width = 340, className = '', swing = true }) {
  return <img className={'inv-sign' + (swing ? ' inv-swing' : '') + ' ' + className} src={ART.sign} width={width} height={Math.round(width * 0.498)} alt="CRDB Bank · CRDB NI MIMI · One Team · One Ambition · One Future" />;
}

// Full-page backdrops: 'savanna' (elephant and Kilimanjaro, light) or 'green' (CRDB pattern, dark).
export function Backdrop({ kind = 'savanna', children, className = '' }) {
  return <div className={'inv-page inv-bg-' + kind + ' ' + className}>{children}</div>;
}

// Bermi Techs: the technology partner, credited in one small line under Trinity Mark (Trinity stays first).
export const BERMI_URL = 'https://bermitechs.com';
export function TrinityCredit({ light = false }) {
  return (
    <div className={'inv-credit' + (light ? ' is-light' : '')}>
      <p>Event experience by <b>Trinity Mark Solutions</b></p>
      <p className="inv-credit-tech">Technology partner · <a href={BERMI_URL} target="_blank" rel="noopener">Bermi Techs</a></p>
    </div>
  );
}

// Country flags for the live attendance screen.
export { Burundi as FlagBurundi, Congo as FlagCongo };
