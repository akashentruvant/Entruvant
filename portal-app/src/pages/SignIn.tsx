import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { landing } from '../App';
import { mock } from '../data';
import { resumeTo } from '../ui/IdleGuard';
import AuthShell from './AuthShell';

type Portal = 'family' | 'partner' | 'charity' | 'advisor';

const PORTAL: Record<Portal, { name: string; sub: string; label: string; h1: string; p: string; foot: string; demo: string; icon: string }> = {
  family: {
    name: 'Family', sub: 'Continue your family’s journey', label: 'Family portal',
    h1: 'Your family’s journey, in one private place.', p: 'Each person sees only their own step. Every answer is private to you and your advisor unless you choose otherwise.',
    foot: 'Accounts are by invitation from your advisor. There is no public sign-up.', demo: 'margaret@avery.family',
    icon: 'M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-6h4v6',
  },
  partner: {
    name: 'Partner', sub: 'Our work together with families', label: 'Partner portal',
    h1: 'Reaching more families, together.', p: 'Introductions and cohorts with Entruvant. You see where each family is. What they say stays with them.',
    foot: 'Partner accounts are set up by Entruvant under a signed partner agreement.', demo: 'harbour@partners.entruvant.com',
    icon: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5',
  },
  charity: {
    name: 'Charity', sub: 'The giving of the families you serve', label: 'Charity portal',
    h1: 'Your giving, in plain sight.', p: 'See what families are giving and what is scheduled. Each family chooses whether you see their name.',
    foot: 'Charity accounts are opened by Entruvant once a family names you in their giving.', demo: 'eastside@charities.entruvant.com',
    icon: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  },
  advisor: {
    name: 'Entruvant team', sub: 'The advisor console', label: 'Entruvant team',
    h1: 'The advisor console.', p: 'Families, tasks, giving and the firm, in one place.',
    foot: 'Staff accounts only.', demo: 'bob@entruvant.com',
    icon: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  },
};
const KEY = 'entruvant-portal';
const remembered = (): Portal | null => {
  try { const v = localStorage.getItem(KEY); return v && v in PORTAL ? (v as Portal) : null; } catch { return null; }
};

const Glyph = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/**
 * Sign in: choose your portal (Family, Partner or Charity; the team's is a quieter link), then sign in.
 * The choice is remembered on this device, so next time the form opens straight away; "All portals"
 * goes back to the choice. Signed out for inactivity: the form opens with a note saying why.
 */
export default function SignIn() {
  const why = new URLSearchParams(useLocation().search).get('signedout');
  const [portal, setPortal] = useState<Portal | null>(() => remembered());
  const [choosing, setChoosing] = useState(() => !remembered());
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { signIn } = useAuth();
  const nav = useNavigate();

  const pick = (p: Portal) => { setPortal(p); setChoosing(false); setErr(''); try { localStorage.setItem(KEY, p); } catch { /* private mode */ } };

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

  if (choosing || !portal) {
    return (
      <AuthShell label="Private client portal" title="Building legacy through leadership." text="One private place for each family’s journey, and for those who walk it with them.">
        <div className="auth-choose">
          <h2>Welcome back</h2>
          <p className="muted">Choose your portal to continue.</p>
          {why && <p className="signedout" role="status">{why === 'max' ? 'You were signed out after 12 hours, as everyone is. Please sign in again.' : 'You were signed out after 30 minutes without activity. Anything you were typing has been kept in this tab.'}</p>}
          <ul className="auth-portals">
            {(['family', 'partner', 'charity'] as Portal[]).map((p) => (
              <li key={p}>
                <button type="button" className="auth-portal" onClick={() => pick(p)}>
                  <span className="auth-portal-ic"><Glyph d={PORTAL[p].icon} /></span>
                  <span className="auth-portal-txt"><b>{PORTAL[p].name}</b><span>{PORTAL[p].sub}</span></span>
                  <Glyph d="M9 6l6 6-6 6" size={18} />
                </button>
              </li>
            ))}
          </ul>
          <p className="auth-team"><button type="button" className="link" onClick={() => pick('advisor')}>Entruvant team sign in</button></p>
          <p className="muted small">Have an invitation code? <Link to="/invite">Accept your invitation</Link></p>
        </div>
      </AuthShell>
    );
  }

  const c = PORTAL[portal];
  return (
    <AuthShell label={c.label} title={c.h1} text={c.p}>
      <form className="auth-form" onSubmit={submit} noValidate>
        <button type="button" className="auth-back link" onClick={() => setChoosing(true)}>← All portals</button>
        <div className="auth-head">
          <span className="auth-portal-ic"><Glyph d={c.icon} /></span>
          <div><h2>Sign in</h2><p className="muted small">{c.label}</p></div>
        </div>
        {why && <p className="signedout" role="status">{why === 'max' ? 'You were signed out after 12 hours, as everyone is. Please sign in again.' : 'You were signed out after 30 minutes without activity. Anything you were typing has been kept in this tab.'}</p>}
        <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
        <p className="err" role="alert">{err}</p>
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="small auth-row"><Link to="/reset">Forgot your password?</Link><Link to="/invite">Accept an invitation</Link></p>
        <p className="muted small">{c.foot}</p>
        {mock && <div className="hint">
          <b>Demo account:</b> {c.demo} · demo2027{' '}
          <button type="button" className="link" onClick={() => { setEmail(c.demo); setPw('demo2027'); }}>Fill in</button>
        </div>}
      </form>
    </AuthShell>
  );
}
