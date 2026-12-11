import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../data';
import { MockBanner } from '../ui/Layout';
import { landing } from '../App';
import { mock } from '../data';

export default function AcceptInvite() {
  const params = useParams();
  const [code, setCode] = useState(params.code ?? '');
  const [who, setWho] = useState<{ email: string; name: string } | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const { acceptInvitation } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    if (code.length >= 6) api.lookupInvitation(code).then(setWho);
    else setWho(null);
  }, [code]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (pw !== pw2) return setErr('The two passwords do not match.');
    try {
      const s = await acceptInvitation(code, pw);
      nav(landing(s));
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <>
      <MockBanner />
      <div className="login family">
        <div className="login-side">
          <Link to="/"><img src={`${import.meta.env.BASE_URL}logo-light.webp`} alt="Entruvant" style={{ height: 36 }} /></Link>
          <div>
            <p className="lbl" style={{ color: 'var(--gold2)' }}>Invitation</p>
            <h1>Welcome. Your advisor has opened a place for you.</h1>
            <p>Set a password and you are in. What you write is private to you and your advisor unless you choose to share it.</p>
          </div>
          <span />
        </div>
        <div className="form">
          <form onSubmit={submit} noValidate>
            <h2>Accept your invitation</h2>
            <label>Invitation code<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. AB12-CD34" /></label>
            {who ? <p className="ok">Invitation for <b>{who.name}</b> ({who.email})</p> : code.length >= 6 && <p className="muted small">No open invitation with that code.</p>}
            <label>Choose a password<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
            <label>Confirm password<input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
            <p className="err" role="alert">{err}</p>
            <button className="btn" disabled={!who}>Create my account</button>
            {mock && <div className="hint"><b>Demo:</b> code GRACE-2027 signs you in as Grace Avery.</div>}
          </form>
        </div>
      </div>
    </>
  );
}
