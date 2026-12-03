// Fingerprint check-in, through the phone's own fingerprint (or face unlock) via the browser (WebAuthn).
// Setting up makes a key on the phone that only opens with the person's finger; checking in asks the phone
// to use that key, which it does only after the finger is read. Nothing about the finger leaves the phone:
// the app keeps only the key's id. Opening takes about a second, like unlocking the phone.

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const challenge = () => crypto.getRandomValues(new Uint8Array(32));

// True when this phone or computer has a fingerprint / face unlock the browser can use.
export async function fingerAvailable() {
  try {
    return typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials
      && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) { return false; }
}

const device = () => {
  const u = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android phone' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows computer' : 'This device';
};

const why = e => (e && e.name === 'NotAllowedError' ? 'Cancelled or not recognised. Try again.'
  : e && e.name === 'InvalidStateError' ? 'This phone already has a fingerprint key for you.'
  : 'Fingerprint not available · ' + ((e && e.message) || 'try again'));

// Sets up a fingerprint key for person k on this device: { id, dev } or { error }.
export async function setupFinger(k, name, email) {
  try {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: challenge(),
      rp: { name: 'Trinity Mark 360', id: location.hostname },
      user: { id: new TextEncoder().encode('tm360-' + k), name: email || k, displayName: name || k },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000, attestation: 'none'
    } });
    return c ? { id: b64(c.rawId), dev: device() } : { error: 'Fingerprint not set up' };
  } catch (e) { return { error: why(e) }; }
}

// Asks for the finger, with one of the person's keys: { ok: true } or { error }. Up to 30 seconds.
export async function checkFinger(keys) {
  if (!keys || !keys.length) return { error: 'Set up your fingerprint first' };
  try {
    const a = await navigator.credentials.get({ publicKey: {
      challenge: challenge(), rpId: location.hostname, userVerification: 'required', timeout: 30000,
      allowCredentials: keys.map(c => ({ type: 'public-key', id: unb64(c.id), transports: ['internal'] }))
    } });
    // The phone only answers after the finger was read (user verification flag in the signed data).
    const flags = a && a.response && a.response.authenticatorData ? new Uint8Array(a.response.authenticatorData)[32] : 0;
    return a && (flags & 0x04) ? { ok: true } : { error: 'Fingerprint not confirmed. Try again.' };
  } catch (e) { return { error: why(e) }; }
}
