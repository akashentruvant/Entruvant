import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MockBanner } from '../ui/Layout';
import { ShareBar } from '../ui/motion';

/**
 * The sign-in layout, shared by sign in, invitation, two-step and reset: the brand on a navy panel
 * (the U, the name, the firm's line, and a few words for the screen), and the form on ivory.
 * On a phone the panel shrinks to a header above the form.
 */
export default function AuthShell({ label, title, text, children }: { label?: string; title?: string; text?: string; children: ReactNode }) {
  const base = import.meta.env.BASE_URL;
  return (
    <>
      <MockBanner />
      <div className="auth">
        <aside className="auth-brand">
          <svg className="auth-ring" viewBox="0 0 600 600" aria-hidden="true"><circle cx="300" cy="300" r="290" /></svg>
          <Link to="/" className="auth-mark" aria-label="Entruvant, sign in">
            <img src={`${base}img/mark-u.webp`} alt="" width={56} height={63} />
            <span>Entruvant</span>
          </Link>
          <div className="auth-words">
            {label && <p className="auth-lbl">{label}</p>}
            {title && <h1>{title}</h1>}
            {text && <p className="auth-text">{text}</p>}
          </div>
          <div className="auth-foot">
            <p className="auth-motto">God at the centre. Family at the heart. Stewardship in everything.</p>
            <div className="auth-links">
              <a href="https://www.entruvant.com/">← entruvant.com</a>
              <ShareBar dark show={['linkedin', 'website', 'email']} />
            </div>
          </div>
        </aside>
        <main className="auth-main">
          <div className="auth-card">{children}</div>
        </main>
      </div>
    </>
  );
}
