import { useEffect, useState, type FormEvent } from 'react';
import { resumeTo } from '../ui/IdleGuard';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { HOME } from '../App';
import AuthShell from './AuthShell';
import TwoStepSetup from './TwoStepSetup';
import { api, mock } from '../data';
import type { TwoStepStatus } from '../data/types';
import { passkeysSupported } from './PasskeyAdd';

/** After the password: ask for the code, or (staff without one yet) set it up. */
export default function TwoStep() {
  const { session, verifyTwoStep, verifyWithPasskey, signOut } = useAuth();
  const [status, setStatus] = useState<TwoStepStatus | null>(null);
  const [useCode, setUseCode] = useState(false);
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session?.pending === 'two-step') api.twoStepStatus().then(setStatus, () => setUseCode(true));
  }, [session?.pending]);

  if (!session) return <Navigate to="/" replace />;
  if (!session.pending) return <Navigate to={HOME[session.user.role]} replace />;
  const cancel = <p className="small"><button type="button" className="link" onClick={async () => { await signOut(); nav('/'); }}>Cancel and sign out</button></p>;

  if (session.pending === 'two-step-setup') {
    return (
      <AuthShell label="Two-step verification" title="One more step to protect our families." text="Entruvant team accounts can see private family information, so each sign-in needs your password and a code from your phone.">
        <h2>Set up two-step verification</h2>
        <TwoStepSetup onDone={(s) => nav(resumeTo(HOME[s.user.role]))} />
        {cancel}
      </AuthShell>
    );
  }

  async function passkey(id: string) {
    setErr('');
    setBusy(true);
    try {
      const s = await verifyWithPasskey(id);
      nav(resumeTo(HOME[s.user.role]));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const keys = passkeysSupported() ? status?.passkeys ?? [] : [];
  if (!status && !useCode) return <AuthShell label="Two-step verification" title="Just checking it’s you." text=""><p className="muted">One moment…</p></AuthShell>;
  if (keys.length > 0 && !useCode) {
    return (
      <AuthShell label="Two-step verification" title="Just checking it’s you." text="Confirm with the passkey on your device: Face ID, Touch ID, Windows Hello or your security key.">
        <div>
          <h2>Use your passkey</h2>
          {keys.map((k) => (
            <p key={k.id}><button className="btn" disabled={busy} onClick={() => passkey(k.id)}>{busy ? 'Waiting for your device…' : keys.length > 1 ? `Use passkey: ${k.name}` : 'Use my passkey'}</button></p>
          ))}
          <p className="err" role="alert">{err}</p>
          {status?.app && <p className="small"><button type="button" className="link" onClick={() => { setErr(''); setUseCode(true); }}>Use a code from my authenticator app instead</button></p>}
          <p className="muted small">On a different device? {status?.app ? "Use your authenticator app, or ask" : "Ask"} Entruvant to reset two-step verification for you.</p>
          {cancel}
        </div>
      </AuthShell>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const s = await verifyTwoStep(code);
      nav(resumeTo(HOME[s.user.role]));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell label="Two-step verification" title="Just checking it’s you." text="Open your authenticator app and enter the 6-digit code for Entruvant.">
      <form onSubmit={submit} noValidate>
        <h2>Enter your code</h2>
        <label>6-digit code
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <p className="err" role="alert">{err}</p>
        <button className="btn" disabled={busy || code.replace(/\s/g, '').length !== 6}>{busy ? 'Checking…' : 'Continue'}</button>
        <p className="muted small">Lost your phone? Ask Entruvant to reset two-step verification for you.</p>
        {keys.length > 0 && <p className="small"><button type="button" className="link" onClick={() => { setErr(''); setUseCode(false); }}>Use my passkey instead</button></p>}
        {mock && <div className="hint"><b>Demo:</b> the code is 123456.</div>}
        {cancel}
      </form>
    </AuthShell>
  );
}
