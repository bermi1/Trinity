// Strict saving: shown over the whole app while a change is only on this device and not on the server yet.
// It stays until the server has it (sent automatically, or with "Send now"), so nobody keeps working
// on records that others cannot see.
export default function SaveGuard({ v }) {
  if (!v.held) return null;
  const n = v.unsaved || 1;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="sg-t" style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(16,10,32,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 380, background: '#fff', color: '#1d1530', borderRadius: 16, padding: '22px 20px', boxShadow: '0 20px 60px rgba(0,0,0,.35)', fontFamily: 'inherit' }}>
        <div style={{ width: 44, height: 44, borderRadius: 22, background: '#FDECEC', color: '#C62828', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 800, marginBottom: 12 }}>!</div>
        <div id="sg-t" style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Not saved to the server yet</div>
        <div style={{ fontSize: 14, lineHeight: 1.5, color: '#4a4160' }}>
          {n === 1 ? '1 change is' : n + ' changes are'} only on this {v.phone ? 'phone' : 'device'}. Nobody else can see {n === 1 ? 'it' : 'them'} until {n === 1 ? 'it reaches' : 'they reach'} the server.
          <br /><br />
          {v.online ? 'The connection is weak.' : 'There is no internet.'} Turn on mobile data or Wi-Fi and keep the app open. {n === 1 ? 'It is' : 'They are'} sent automatically; this closes once the server has {n === 1 ? 'it' : 'them'}.
        </div>
        <button onClick={v.sendNow} disabled={v.sending} style={{ marginTop: 18, width: '100%', height: 46, border: 'none', borderRadius: 12, background: v.sending ? '#8d84a3' : '#2B1459', color: '#fff', fontSize: 15, fontWeight: 700, cursor: v.sending ? 'default' : 'pointer' }}>
          {v.sending ? 'Sending…' : 'Send now'}
        </button>
      </div>
    </div>
  );
}
