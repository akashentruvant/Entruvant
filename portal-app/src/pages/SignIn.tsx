import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ShareBar } from '../ui/motion';
import { MockBanner } from '../ui/Layout';
import { landing } from '../App';
import { mock } from '../data';
import { resumeTo } from '../ui/IdleGuard';

type Tab = 'family' | 'partner' | 'charity' | 'advisor';

const COPY: Record<Tab, { label: string; h1: string; p: string; foot: string; demo: string }> = {
  family: { label: 'Client sign in', h1: 'Your family’s journey, in one private place.', p: 'Each person sees only their own step. Every answer is private to you and your advisor unless you choose otherwise.', foot: 'Accounts are by invitation from your advisor. There is no public sign-up.', demo: 'margaret@avery.family' },
  partner: { label: 'Partner sign in', h1: 'Reaching more families, together.', p: 'Introductions and cohorts with Entruvant. You see where each family is. What they say stays with them.', foot: 'Partner accounts are set up by Entruvant under a signed partner agreement.', demo: 'harbour@partners.entruvant.com' },
  charity: { label: 'Charity sign in', h1: 'Your giving, in plain sight.', p: 'See what families are giving and what is scheduled. Each family chooses whether you see their name.', foot: 'Charity accounts are opened by Entruvant once a family names you in their giving.', demo: 'eastside@charities.entruvant.com' },
  advisor: { label: 'Entruvant team', h1: 'Advisor console.', p: 'Invite families, follow each member’s progress, publish Snapshots and Blueprints.', foot: 'Staff accounts only.', demo: 'bob@entruvant.com' },
};

export default function SignIn() {
  const [tab, setTab] = useState<Tab>('family');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { signIn } = useAuth();
  const nav = useNavigate();
  const c = COPY[tab];
  const why = new URLSearchParams(useLocation().search).get('signedout');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const s = await signIn(email, pw);
      nav(s.pending ? landing(s) : resumeTo(landing(s)));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <MockBanner />
      <div className={'login ' + tab}>
        <div className="login-side">
          <Link to="/"><img src={`${import.meta.env.BASE_URL}logo-light.webp`} alt="Entruvant" style={{ height: 36 }} /></Link>
          <div>
            <p className="lbl" style={{ color: 'var(--gold2)' }}>{c.label}</p>
            <h1>{c.h1}</h1>
            <p>{c.p}</p>
          </div>
          <div className="login-foot">
            <p className="small"><a href="https://www.entruvant.com/">← Back to entruvant.com</a></p>
            <ShareBar dark show={['whatsapp', 'linkedin', 'website', 'email']} />
          </div>
        </div>
        <div className="form">
          <form onSubmit={submit} noValidate>
            <div className="tabs" role="tablist" aria-label="Account type">
              {(['family', 'partner', 'charity', 'advisor'] as Tab[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setErr(''); }}>
                  {t === 'advisor' ? 'Team' : t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <h2>Sign in</h2>
            {why && <p className="signedout" role="status">{why === 'max' ? 'You were signed out after 12 hours, as everyone is. Please sign in again.' : 'You were signed out after 30 minutes without activity. Anything you were typing has been kept in this tab.'}</p>}
            <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label>Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
            <p className="err" role="alert">{err}</p>
            <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            <p className="small"><Link to="/reset">Forgot your password?</Link></p>
            <p className="muted small">{c.foot}</p>
            <p className="muted small">Have an invitation code? <Link to="/invite">Accept your invitation</Link></p>
            {mock && <div className="hint">
              <b>Demo account:</b> {c.demo} · demo2027{' '}
              <button type="button" className="link" onClick={() => { setEmail(c.demo); setPw('demo2027'); }}>Fill in</button>
            </div>}
          </form>
        </div>
      </div>
    </>
  );
}
