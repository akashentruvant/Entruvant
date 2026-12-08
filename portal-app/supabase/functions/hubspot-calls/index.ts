// Calls booked in HubSpot for one day, for the Entruvant team's Today page (Delivery).
// A meeting appears in HubSpot when someone books it through a HubSpot meetings link, logs it,
// or has their Google or Microsoft calendar connected to HubSpot (Profile > Calendar).
// Staff only, after two-step verification. Read live: titles, times, owner, outcome. Never stored.
import { asCaller, handler, json, UserError } from '../_shared/http.ts';
import { hs, HUBSPOT_PORTAL } from '../_shared/hubspot.ts';

Deno.serve(handler(async (req) => {
  const { data: role } = await asCaller(req).rpc('my_role');
  if (role !== 'advisor') throw new UserError('Entruvant team only.', 403);

  const body = await req.json().catch(() => ({}));
  const from = Date.parse(body.from), to = Date.parse(body.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 8 * 86400000) throw new UserError('Give a day (from, to).');

  const meetings: Record<string, string | null>[] = [];
  let after: string | undefined;
  do {
    const r = await hs('POST', '/crm/v3/objects/meetings/search', {
      filterGroups: [{ filters: [{ propertyName: 'hs_meeting_start_time', operator: 'BETWEEN', value: String(from), highValue: String(to - 1) }] }],
      properties: ['hs_meeting_title', 'hs_meeting_start_time', 'hs_meeting_end_time', 'hubspot_owner_id', 'hs_meeting_outcome', 'hs_meeting_source'],
      sorts: [{ propertyName: 'hs_meeting_start_time', direction: 'ASCENDING' }],
      limit: 100, after,
    });
    for (const m of r.results ?? []) meetings.push({ id: m.id, ...m.properties });
    after = r.paging?.next?.after;
  } while (after && meetings.length < 300);

  const owners = new Map<string, string>();
  try {
    const r = await hs('GET', '/crm/v3/owners?limit=100');
    for (const o of r.results ?? []) owners.set(String(o.id), [o.firstName, o.lastName].filter(Boolean).join(' ') || o.email);
  } catch { /* no owners scope */ }

  // Whose calendar is synced: anyone with a meeting from a calendar sync in the last 60 days.
  const synced = new Set<string>();
  try {
    const r = await hs('POST', '/crm/v3/objects/meetings/search', {
      filterGroups: [{ filters: [
        { propertyName: 'hs_meeting_source', operator: 'EQ', value: 'BIDIRECTIONAL_SYNC' },
        { propertyName: 'hs_createdate', operator: 'GTE', value: String(Date.now() - 60 * 86400000) },
      ] }],
      properties: ['hubspot_owner_id'], limit: 100,
    });
    for (const m of r.results ?? []) if (m.properties.hubspot_owner_id) synced.add(owners.get(m.properties.hubspot_owner_id) ?? m.properties.hubspot_owner_id);
  } catch { /* leave empty */ }

  return json({
    calls: meetings.map((m) => ({
      id: m.id, title: m.hs_meeting_title || 'Meeting', start: m.hs_meeting_start_time, end: m.hs_meeting_end_time ?? undefined,
      owner: m.hubspot_owner_id ? owners.get(m.hubspot_owner_id) ?? 'Someone' : 'Nobody',
      outcome: m.hs_meeting_outcome ?? undefined, fromCalendar: m.hs_meeting_source === 'BIDIRECTIONAL_SYNC',
      url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-47/${m.id}`,
    })),
    calendarsSynced: [...synced],
    fetchedAt: new Date().toISOString(),
  });
}));
