import { supabase } from '../lib/supabase';

const KEY = 'tm360-push';
const b64 = s => { const p = (s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'), r = atob(p); return Uint8Array.from(r, c => c.charCodeAt(0)); };
// The VAPID public key is public by design (the private key lives only on the server).
const VAPID_PUBLIC = 'BH1F1oePxmoblUKdM9x9Q5KVWIzEFuOawp2R2ABRLmLsR9BwiXxvPF73JLH_0bnk6LApz9XGC85luX5sLIyT01U';
export const pushKey = () => (import.meta.env && import.meta.env.VITE_VAPID_PUBLIC_KEY) || VAPID_PUBLIC;
export const pushChoice = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
export const setPushChoice = v => { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } };
export const pushSupported = () => typeof navigator !== 'undefined' && !navigator.webdriver && !!pushKey() && !!supabase && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// Asks permission, subscribes this phone and saves the subscription for the signed-in person.
export async function enablePush(personKey) {
  if (!pushSupported()) return false;
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(pushKey()) });
  const j = sub.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert({ person_key: personKey, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
  return !error;
}
