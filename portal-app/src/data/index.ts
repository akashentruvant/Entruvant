import { MockBackend, browserKV } from './mock';
import type { PortalApi } from './api';

// Swap this one line for a SupabaseBackend when the database exists.
export const backend = new MockBackend(browserKV(localStorage), browserKV(sessionStorage));
export const api: PortalApi = backend;
export { AccessDenied } from './api';
