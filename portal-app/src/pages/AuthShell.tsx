import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MockBanner } from '../ui/Layout';
import { ShareBar } from '../ui/motion';

/**
 * The sign-in layout, shared by sign in, invitation, two-step and reset: the full logo centred on a
 * navy panel, and the form on ivory. Each screen's own words sit with its form.
 * On a phone the panel shrinks to a header above the form.
 */
export default function AuthShell({ back, children }: { back?: boolean; children: ReactNode }) {
  const base = import.meta.env.BASE_URL;
  return (
    <>
      <MockBanner />
      <div className="auth">
        <aside className="auth-brand">
          <svg className="auth-ring" viewBox="0 0 600 600" aria-hidden="true"><circle cx="300" cy="300" r="290" /></svg>
          <Link to="/" className="auth-mark" aria-label="Entruvant, sign in">
            <img src={`${base}logo-light.webp`} alt="Entruvant, building legacy through leadership" width={1200} height={245} />
          </Link>
          <div className="auth-foot">
            <p className="auth-motto" aria-label="God at the centre. Family at the heart. Stewardship in everything.">
              {['God at the centre', 'Family at the heart', 'Stewardship in everything'].map((t, i) => (
                <span key={t} aria-hidden="true">{i > 0 && <i className="auth-dot" />}{t}</span>
              ))}
            </p>
            <div className="auth-links">
              <a href="https://www.entruvant.com/">← entruvant.com</a>
              <ShareBar dark show={['linkedin', 'website', 'email']} />
            </div>
          </div>
        </aside>
        <main className="auth-main">
          <div className="auth-card">
            {back && <Link to="/" className="auth-back auth-back-top">← Back to sign in</Link>}
            {children}
          </div>
        </main>
      </div>
    </>
  );
}
