import { MockBackend, browserKV, memoryKV, type KV } from './mock';
import { SupabaseBackend } from './supabase';
import type { PortalApi } from './api';

// Browser storage can be missing or blocked (private mode, sandboxed previews): fall back to memory.
function store(get: () => Storage): KV {
  try {
    const s = get();
    s.setItem('__t', '1');
    s.removeItem('__t');
    return browserKV(s);
  } catch {
    return memoryKV();
  }
}

// The live database is used when the build is given its address (VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY, both public by design: the database's rules do the protecting).
// Without them the portal runs on demo data kept in the visitor's browser.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isLive = Boolean(url && key);
export const mock: MockBackend | null = isLive ? null : new MockBackend(store(() => localStorage), store(() => sessionStorage));
export const live: SupabaseBackend | null = isLive ? new SupabaseBackend(url!, key!) : null;
export const api: PortalApi = (live ?? mock)!;

/** Restore a saved sign-in before the first render (live only; the demo is synchronous). */
export const ready: Promise<void> = live ? live.init() : Promise.resolve();
export { AccessDenied } from './api';
