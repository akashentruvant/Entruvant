import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import { useLoad } from '../ui/hooks';
import { Loading, PageHead } from '../ui/bits';
import TwoStepSetup from './TwoStepSetup';

export default function Security() {
  const [n, setN] = useState(0);
  const [setting, setSetting] = useState(false);
  const { data, error } = useLoad(() => api.twoStepStatus(), [n]);
  if (!data) return <Loading error={error} />;

  return (
    <>
      <PageHead label="Your account" title="Security">
        Keep your account, and your family’s information, safe.
      </PageHead>
      <section className="card">
        <p className="lbl">Two-step verification</p>
        {data.enabled ? (
          <p><b>On.</b> Each sign-in asks for a code from your authenticator app.{data.required && ' Entruvant team accounts always need it.'}</p>
        ) : setting ? (
          <TwoStepSetup onDone={() => { setSetting(false); setN(n + 1); }} />
        ) : (
          <>
            <p><b>Off.</b> Add a second step: after your password, a 6-digit code from an app on your phone. Someone who learns your password still cannot get in.</p>
            <button className="btn" onClick={() => setSetting(true)}>Set up two-step verification</button>
          </>
        )}
      </section>
      <section className="card">
        <p className="lbl">Password</p>
        <p>To change your password, we email you a link.</p>
        <Link to="/reset">Change my password</Link>
      </section>
      <section className="card">
        <p className="lbl">Keep in mind</p>
        <p>Entruvant will never ask for your password or a code, and never changes bank or payment details by email or message.</p>
      </section>
    </>
  );
}
