// HubSpot constants and a small client, shared by hubspot-sync and hubspot-pipeline.
export const HUBSPOT_PORTAL = '52372476';
export const PIPELINE = '975740801'; // "Family Journey", created 8 Dec 2026
export const STAGES: { key: string; id: string; label: string }[] = [
  { key: 'snapshot', id: '1510539638', label: 'Legacy Snapshot' },
  { key: 'discovery', id: '1510539639', label: 'Discovery' },
  { key: 'cornerstone', id: '1510539640', label: 'Cornerstone' },
  { key: 'blueprint', id: '1510539641', label: 'Blueprint' },
  { key: 'academy', id: '1510539642', label: 'Academy' },
  { key: 'mantle', id: '1510539643', label: 'The Mantle' },
  { key: 'cadence', id: '1510539644', label: 'Cadence' },
  { key: 'paused', id: '1510539645', label: 'Paused' },
];
export const STAGE: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.key, s.id]));

export async function hs(method: string, path: string, body?: unknown) {
  const token = Deno.env.get('HUBSPOT_TOKEN');
  if (!token) throw new Error('HUBSPOT_TOKEN is not set');
  const r = await fetch('https://api.hubapi.com' + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`HubSpot ${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}`), { status: r.status });
  return text ? JSON.parse(text) : {};
}
