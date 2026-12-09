import { useState, type FormEvent } from 'react';
import type { Session } from '../data/types';
import { useAuth } from '../auth/AuthContext';
import { mock } from '../data';

/** A sensible default name, so most people only press the button. */
function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android phone';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows computer';
  return 'This device';
}

/** Supabase refused to switch on WebAuthn for the live project (9 Dec: "not currently supported"). Shown in the demo only until it is. */
export const PASSKEYS_LIVE = false;
export const passkeysSupported = () => (mock || PASSKEYS_LIVE) && typeof window !== 'undefined' && !!window.PublicKeyCredential;

/** Creates a passkey on this device. The browser asks for Face ID, Touch ID, Windows Hello or a security key. */
export default function PasskeyAdd({ onDone, cta = 'Create a passkey' }: { onDone: (s: Session) => void; cta?: string }) {
  const { addPasskey } = useAuth();
  const [name, setName] = useState(deviceName);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      onDone(await addPasskey(name));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!passkeysSupported()) return <p className="muted">This browser cannot create passkeys. Use an authenticator app instead.</p>;
  return (
    <form onSubmit={submit} noValidate>
      <p>A passkey lets you confirm it’s you with Face ID, Touch ID, Windows Hello or a security key. There is no code to type, and it cannot be phished.</p>
      <label>Name this passkey
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="err" role="alert">{err}</p>
      <button className="btn" disabled={busy}>{busy ? 'Waiting for your device…' : cta}</button>
      {mock && <div className="hint"><b>Demo:</b> no real passkey is created, and your device will not ask.</div>}
    </form>
  );
}
