import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import { useUser } from '../auth/AuthContext';
import { localDay, fmtDate } from '../ui/hooks';
import type { DeletionRequest } from '../data/types';
import { useLoad } from '../ui/hooks';
import { Loading, PageHead } from '../ui/bits';
import { AREA_LABEL } from '../ui/usage';
import TwoStepChoice, { AppSetup } from './TwoStepSetup';
import PasskeyAdd, { passkeysSupported } from './PasskeyAdd';

export default function Security() {
  const [n, setN] = useState(0);
  const [setting, setSetting] = useState<'' | 'any' | 'app' | 'passkey'>('');
  const me = useUser();
  const [scope, setScope] = useState<DeletionRequest['scope']>('me');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const { data, error } = useLoad(async () => ({ ...(await api.twoStepStatus()), requests: await api.deletionRequests() }), [n]);

  async function download() {
    setMsg('');
    try {
      const out = await api.exportMyData();
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `entruvant-my-information-${localDay()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (x) {
      setMsg((x as Error).message);
    }
  }

  const [keyErr, setKeyErr] = useState('');
  function done() {
    setSetting('');
    setKeyErr('');
    setN(n + 1);
  }
  async function removeKey(id: string, name: string) {
    if (!confirm(`Remove the passkey “${name}”? You will not be able to use it to sign in.`)) return;
    setKeyErr('');
    try {
      await api.removePasskey(id);
      setN(n + 1);
    } catch (x) {
      setKeyErr((x as Error).message);
    }
  }

  async function askDelete() {
    setMsg('');
    try {
      await api.requestDeletion(scope, note);
      setNote('');
      setN(n + 1);
    } catch (x) {
      setMsg((x as Error).message);
    }
  }
  if (!data) return <Loading error={error} />;

  return (
    <>
      <PageHead label="Your account" title="Security">
        Keep your account, and your family’s information, safe.
      </PageHead>
      <section className="card">
        <p className="lbl">Two-step verification</p>
        {setting ? (
          <>
            {setting === 'any' ? <TwoStepChoice onDone={done} /> : setting === 'app' ? <AppSetup onDone={done} /> : <PasskeyAdd onDone={done} cta="Add this passkey" />}
            <p className="small"><button type="button" className="link" onClick={() => setSetting('')}>Cancel</button></p>
          </>
        ) : data.enabled ? (
          <>
            <p><b>On.</b> Each sign-in asks for {data.passkeys.length ? 'your passkey' : 'a code from your authenticator app'}{data.passkeys.length && data.app ? ', or a code from your authenticator app' : ''}.{data.required && ' Entruvant team accounts always need it.'}</p>
            <ul className="plain">
              {data.app && <li><b>Authenticator app</b></li>}
              {data.passkeys.map((k) => (
                <li key={k.id}>
                  <b>Passkey: {k.name}</b> <span className="muted small">added {fmtDate(k.createdAt)}</span>{' '}
                  <button type="button" className="link small danger" onClick={() => removeKey(k.id, k.name)}>Remove</button>
                </li>
              ))}
            </ul>
            <p className="small">
              {passkeysSupported() && <button type="button" className="link" onClick={() => setSetting('passkey')}>Add a passkey on this device</button>}
              {!data.app && <>{passkeysSupported() && ' · '}<button type="button" className="link" onClick={() => setSetting('app')}>Add an authenticator app</button></>}
            </p>
          </>
        ) : (
          <>
            <p><b>Off.</b> Add a second step after your password: {passkeysSupported() ? 'a passkey (Face ID, Touch ID or Windows Hello) or a code from an app on your phone' : 'a 6-digit code from an app on your phone'}. Someone who learns your password still cannot get in.</p>
            <button className="btn" onClick={() => setSetting('any')}>Set up two-step verification</button>
          </>
        )}
        <p className="err" role="alert">{keyErr}</p>
      </section>
      {(me.role === 'family' || me.role === 'advisor') && <EmailAlerts />}
      <section className="card">
        <p className="lbl">Password</p>
        <p>To change your password, we email you a link.</p>
        <Link to="/reset">Change my password</Link>
      </section>
      {me.role !== 'advisor' && (
        <section className="card">
          <p className="lbl">Your information</p>
          <p>Your information belongs to you and your family. Download a copy of everything you can see in the portal, at any time.</p>
          <button className="btn" onClick={download}>Download my information</button>
          <p className="small muted">The download is recorded in your family’s access log.</p>
          {me.role === 'family' && <YourUse />}
          <hr />
          <p><b>Ask for your information to be deleted.</b> Entruvant will confirm with you before anything is removed, then delete it within 30 days. A record that the request was made is kept.</p>
          {me.role === 'family' && (
            <label>What should be deleted
              <select value={scope} onChange={(e) => setScope(e.target.value as DeletionRequest['scope'])}>
                <option value="me">My own information</option>
                <option value="family">Our whole family’s information</option>
              </select>
            </label>
          )}
          <label>Anything we should know (optional)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button className="btn secondary" onClick={askDelete}>Send deletion request</button>
          {data.requests.map((r) => (
            <p key={r.id} className="small">Request of {fmtDate(r.createdAt)} ({r.scope === 'family' ? 'whole family' : 'my information'}): <b>{r.status === 'open' ? 'received, Entruvant will be in touch' : r.status}</b></p>
          ))}
          <p className="err" role="alert">{msg}</p>
        </section>
      )}
      <section className="card">
        <p className="lbl">Keep in mind</p>
        <p>Entruvant will never ask for your password or a code, and never changes bank or payment details by email or message.</p>
      </section>
    </>
  );
}

/** Notification emails: on by default; they only ever say that something is waiting. */
function EmailAlerts() {
  const { data, reload } = useLoad(() => api.emailAlerts(), []);
  const [busy, setBusy] = useState(false);
  const flip = async () => { setBusy(true); try { await api.setEmailAlerts(!data); reload(); } finally { setBusy(false); } };
  return (
    <section className="card">
      <p className="lbl">Notifications</p>
      <p>When a task, message, comment or document is waiting for you, or a task is due tomorrow or overdue, the bell at the top of the portal shows it. If you have not seen it within ten minutes, we also send one short email.</p>
      <p className="small muted" style={{ margin: 0 }}>For your privacy the email says only how many things are waiting, never what they are or who they are from. At most one email an hour.</p>
      {data != null && (
        <label className="todo" style={{ borderTop: 0 }}>
          <input type="checkbox" checked={data} disabled={busy} onChange={flip} />
          <span>Email me when something is waiting</span>
        </label>
      )}
    </section>
  );
}

/** Tells a family member what we record about their use of the portal, and shows them it. */
function YourUse() {
  const { data } = useLoad(() => api.usage(), []);
  return (
    <>
      <hr />
      <p><b>How you use the portal.</b> So your advisor can help you, we record when you open the portal and which sections you open (for example Tasks or Academy), and when. We never record what you type or read. Your advisor sees this; nobody else in your family does. We keep it for 12 months, and it is included in your download.</p>
      {data && data.length > 0 && (
        <details>
          <summary className="small">See what we have recorded ({data.length})</summary>
          {data.slice(0, 30).map((e) => (
            <div key={e.id} className="row small" style={{ padding: '6px 0' }}>
              <span style={{ flex: 1 }}>{AREA_LABEL[e.area]}</span>
              <span className="muted">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
          ))}
        </details>
      )}
    </>
  );
}
