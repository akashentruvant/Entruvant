import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../data';
import type { Session, TwoStepSetup as Setup } from '../data/types';
import { useAuth } from '../auth/AuthContext';
import PasskeyAdd, { passkeysSupported } from './PasskeyAdd';

/** Choose a passkey (default where the browser supports it) or an authenticator app. */
export default function TwoStepChoice({ onDone }: { onDone: (s: Session) => void }) {
  const [how, setHow] = useState<'passkey' | 'app'>(passkeysSupported() ? 'passkey' : 'app');
  if (!passkeysSupported()) return <AppSetup onDone={onDone} />;
  return (
    <>
      <div className="tabs" style={{ marginBottom: 16 }} role="tablist" aria-label="How to confirm it’s you">
        <button type="button" role="tab" aria-selected={how === 'passkey'} className={how === 'passkey' ? 'on' : ''} onClick={() => setHow('passkey')}>Passkey</button>
        <button type="button" role="tab" aria-selected={how === 'app'} className={how === 'app' ? 'on' : ''} onClick={() => setHow('app')}>Authenticator app</button>
      </div>
      {how === 'passkey' ? <PasskeyAdd onDone={onDone} /> : <AppSetup onDone={onDone} />}
    </>
  );
}

/** Shows the QR code and asks for the first code. */
export function AppSetup({ onDone }: { onDone: (s: Session) => void }) {
  const { verifyTwoStep } = useAuth();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.startTwoStepSetup().then(setSetup, (e) => setErr((e as Error).message));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!setup) return;
    setErr('');
    setBusy(true);
    try {
      onDone(await verifyTwoStep(code, setup.factorId));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <ol className="steps">
        <li>Install an authenticator app on your phone: Google Authenticator, Microsoft Authenticator or 1Password all work.</li>
        <li>In the app, add an account and scan this code.</li>
      </ol>
      {setup?.qr && <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} style={{ background: '#fff', padding: 8 }} />}
      {setup && <p className="small muted">Can’t scan it? Type this key into the app instead: <code style={{ wordBreak: 'break-all' }}>{setup.secret}</code></p>}
      <label>3. Enter the 6-digit code the app shows
        <input inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      <p className="err" role="alert">{err}</p>
      <button className="btn" disabled={!setup || busy || code.replace(/\s/g, '').length !== 6}>{busy ? 'Checking…' : 'Switch on two-step verification'}</button>
    </form>
  );
}
