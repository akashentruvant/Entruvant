import { createContext, useContext, useState, type ReactNode } from 'react';
import { api } from '../data';
import type { Session } from '../data/types';

interface AuthCtx {
  session: Session | null;
  signIn(email: string, password: string): Promise<Session>;
  acceptInvitation(code: string, password: string): Promise<Session>;
  verifyTwoStep(code: string, factorId?: string): Promise<Session>;
  addPasskey(name: string): Promise<Session>;
  verifyWithPasskey(id: string): Promise<Session>;
  signOut(): Promise<void>;
}

/** A new sign-in starts the 12-hour clock and the idle clock afresh (see ui/IdleGuard). */
function fresh() {
  const now = String(Date.now());
  localStorage.setItem('ent_session_started', now);
  localStorage.setItem('ent_last_active', now);
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => api.currentSession());
  const value: AuthCtx = {
    session,
    async signIn(e, p) {
      const s = await api.signIn(e, p);
      fresh();
      setSession(s);
      return s;
    },
    async acceptInvitation(c, p) {
      const s = await api.acceptInvitation(c, p);
      fresh();
      setSession(s);
      return s;
    },
    async verifyTwoStep(c, f) {
      const s = await api.verifyTwoStep(c, f);
      setSession(s);
      return s;
    },
    async addPasskey(n) {
      const s = await api.addPasskey(n);
      setSession(s);
      return s;
    },
    async verifyWithPasskey(id) {
      const s = await api.verifyWithPasskey(id);
      setSession(s);
      return s;
    },
    async signOut() {
      await api.signOut();
      localStorage.removeItem('ent_session_started');
      localStorage.removeItem('ent_last_active');
      setSession(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}

export function useUser() {
  const { session } = useAuth();
  if (!session) throw new Error('Not signed in');
  return session.user;
}
