import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../data';
import AuthShell from './AuthShell';

/** Without a token: ask for the email. With one (from the emailed link): choose a new password. */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setErr('');
    setBusy(true);
    try {
      await fn();
      setDone(true);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (token) {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      if (pw !== pw2) return setErr('The two passwords do not match.');
      run(() => api.completePasswordReset(token, pw));
    };
    return (
      <AuthShell label="Password reset" title="Choose a new password." text="Use at least 10 characters. A short sentence you will remember works well.">
        {done ? (
          <div>
            <h2>Password changed</h2>
            <p>For your safety, you have been signed out everywhere. Sign in with your new password.</p>
            <Link className="btn" to="/">Sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2>New password</h2>
            <label>New password<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
            <label>Confirm new password<input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
            <p className="err" role="alert">{err}</p>
            <button className="btn" disabled={busy || !pw}>{busy ? 'Saving…' : 'Save new password'}</button>
            <p className="small"><Link to="/reset">Ask for a new link</Link></p>
          </form>
        )}
      </AuthShell>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => api.requestPasswordReset(email));
  };
  return (
    <AuthShell label="Password reset" title="Forgotten your password?" text="Enter the email address you sign in with. We will send a link to choose a new one.">
      {done ? (
        <div>
          <h2>Check your inbox</h2>
          <p>If there is an account for {email}, a link is on its way. It works once, for one hour.</p>
          <p className="muted small">Nothing there after a few minutes? Check your spam folder, or ask your advisor.</p>
          <Link to="/">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h2>Reset your password</h2>
          <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <p className="err" role="alert">{err}</p>
          <button className="btn" disabled={busy || !email.includes('@')}>{busy ? 'Sending…' : 'Send me a link'}</button>
          <p className="small"><Link to="/">Back to sign in</Link></p>
        </form>
      )}
    </AuthShell>
  );
}
