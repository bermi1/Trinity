import { Component } from 'react';

// If a screen fails to show, the app quietly reloads itself with fresh data from the server: the person stays
// signed in and nothing saved is wiped (changes not on the server yet stay in the outbox and are sent after the
// reload). Only if it fails again straight away is the page reset to the home screen (and saved demo data cleared),
// and only if that fails too is a simple "Reload" shown, never a data reset.
const KEY = 'tm360-recover';
const WINDOW = 20000;

function attempts() {
  try { const r = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return r && Date.now() - r.at < WINDOW ? r.n : 0; } catch (e) { return 0; }
}
function note(n) { try { sessionStorage.setItem(KEY, JSON.stringify({ n, at: Date.now() })); } catch (e) { /* private mode */ } }

export default class ErrorBoundary extends Component {
  state = { error: null, waiting: false };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Trinity Mark 360 crashed:', error, info && info.componentStack);
    const n = attempts();
    if (n >= 2) return; // shows the Reload button
    note(n + 1);
    if (n === 1) {
      // Second time in a row: open on the home screen; demo data saved in this browser is cleared. Sign-in is kept.
      try { localStorage.removeItem('tm360data'); } catch (e) { /* none */ }
      try { const s = JSON.parse(localStorage.getItem('tm360') || '{}'); delete s.page; delete s.projectId; delete s.jobId; localStorage.setItem('tm360', JSON.stringify(s)); } catch (e) { /* none */ }
    }
    this.setState({ waiting: true });
    setTimeout(() => { try { location.reload(); } catch (e) { /* not in a browser */ } }, 300);
  }

  reload = () => { note(0); try { location.reload(); } catch (e) { /* not in a browser */ } };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#F4F1FA' }}>
        <div style={{ maxWidth: 360, background: '#fff', border: '1px solid #E8E4EF', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center' }}>
          <span style={{ font: "600 11px 'IBM Plex Mono',monospace", letterSpacing: '.16em', color: '#8A7239' }}>TRINITY MARK 360</span>
          {this.state.waiting ? (
            <p style={{ margin: 0, color: '#4a4160', fontSize: 15, fontWeight: 600 }}>Refreshing…</p>
          ) : (
            <>
              <p style={{ margin: 0, color: '#4a4160', fontSize: 15, lineHeight: 1.5 }}>The page did not load. Check the internet and reload.</p>
              <button onClick={this.reload} style={{ height: 44, border: 'none', borderRadius: 10, background: '#2B1459', color: '#fff', fontWeight: 700, fontSize: 14 }}>Reload</button>
            </>
          )}
        </div>
      </div>
    );
  }
}
