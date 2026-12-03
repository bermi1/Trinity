// Shown when the phone loses its connection, or while changes are waiting to be saved.
export default function OfflineBanner({ v }) {
  const n = v.unsaved || 0;
  if (v.online && !n) return null;
  const waiting = n ? ' · ' + n + (n === 1 ? ' change' : ' changes') + ' waiting' : '';
  return (
    <div className="m-offline" role="status">
      {v.online ? 'Saving' + waiting + ' · keep the app open' : 'You’re offline. '}
      {v.online ? '' : v.db ? 'Your changes are kept on this phone and saved when you reconnect' + waiting + '.' : 'The demo keeps working on this phone.'}
    </div>
  );
}
