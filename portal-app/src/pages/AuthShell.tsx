import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MockBanner } from '../ui/Layout';

/** The two-column sign-in layout, shared by the sign-in, invitation, code and reset screens. */
export default function AuthShell({ label, title, text, children }: { label: string; title: string; text: string; children: ReactNode }) {
  return (
    <>
      <MockBanner />
      <div className="login family">
        <div className="login-side">
          <Link to="/"><img src={`${import.meta.env.BASE_URL}logo-light.webp`} alt="Entruvant" style={{ height: 36 }} /></Link>
          <div>
            <p className="lbl" style={{ color: 'var(--gold2)' }}>{label}</p>
            <h1>{title}</h1>
            <p>{text}</p>
          </div>
          <span />
        </div>
        <div className="form">{children}</div>
      </div>
    </>
  );
}
