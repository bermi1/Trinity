import { useState } from 'react';
import { pushSupported, pushChoice, setPushChoice, enablePush } from '../mobile/push';

// After sign-in: a small offer to turn on phone pop-up notifications. Asked once; the choice is remembered.
export default function PushPrompt({ personKey }) {
  const [hide, setHide] = useState(() => !pushSupported() || !!pushChoice() || (typeof Notification !== 'undefined' && Notification.permission === 'denied'));
  if (hide || !personKey) return null;
  const done = v => { setPushChoice(v); setHide(true); };
  return (
    <div className="inst" role="dialog" aria-label="Phone notifications" style={{ bottom: 'auto', top: 12 }}>
      <img src="/icon-192.png" alt="" />
      <div className="inst-t"><b>Turn on phone notifications</b><span>Get a pop-up when something needs you, even when the app is closed.</span></div>
      <div className="inst-b">
        <button type="button" className="inst-go" onClick={async () => { let ok = false; try { ok = await enablePush(personKey); } catch (e) { console.warn('Push', e); } done(ok ? 'on' : 'no'); }}>Turn on</button>
        <button type="button" className="inst-later" onClick={() => done('no')}>Not now</button>
      </div>
    </div>
  );
}
