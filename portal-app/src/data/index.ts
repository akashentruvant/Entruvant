import { MockBackend, browserKV, memoryKV, type KV } from './mock';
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

// Swap this one line for a SupabaseBackend when the database exists.
export const backend = new MockBackend(store(() => localStorage), store(() => sessionStorage));
export const api: PortalApi = backend;
export { AccessDenied } from './api';
