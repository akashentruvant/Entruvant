// The "Family Journey" pipeline as HubSpot holds it, for the Entruvant team's console.
// Staff only, after two-step verification (the database decides: my_role() is empty until then).
// Read-only: names, stages, owners and dates. Nothing from the portal is added to it.
import { admin, asCaller, handler, json, UserError } from '../_shared/http.ts';
import { hs, HUBSPOT_PORTAL, PIPELINE, STAGES } from '../_shared/hubspot.ts';

Deno.serve(handler(async (req) => {
  const { data: role } = await asCaller(req).rpc('my_role');
  if (role !== 'advisor') throw new UserError('Entruvant team only.', 403);

  const deals: Record<string, string | null>[] = [];
  let after: string | undefined;
  do {
    const r = await hs('POST', '/crm/v3/objects/deals/search', {
      filterGroups: [{ filters: [{ propertyName: 'pipeline', operator: 'EQ', value: PIPELINE }] }],
      properties: ['dealname', 'dealstage', 'amount', 'hubspot_owner_id', 'createdate', 'hs_lastmodifieddate', 'closedate', 'notes_last_contacted'],
      sorts: [{ propertyName: 'hs_lastmodifieddate', direction: 'DESCENDING' }],
      limit: 100, after,
    });
    for (const d of r.results ?? []) deals.push({ id: d.id, ...d.properties });
    after = r.paging?.next?.after;
  } while (after && deals.length < 500);

  // Owner names need HubSpot's owners permission; without it, owners are simply not shown.
  const owners = new Map<string, string>();
  try {
    const r = await hs('GET', '/crm/v3/owners?limit=100');
    for (const o of r.results ?? []) owners.set(String(o.id), [o.firstName, o.lastName].filter(Boolean).join(' ') || o.email);
  } catch { /* no owners scope */ }

  const { data: links } = await admin().from('hubspot_links').select('family_id, deal_id');
  const portal = new Map((links ?? []).map((l) => [l.deal_id, l.family_id]));

  return json({
    stages: STAGES.map(({ id, label }) => ({ id, label })),
    deals: deals.map((d) => ({
      id: d.id, name: d.dealname ?? 'Untitled', stageId: d.dealstage, amount: d.amount ? Number(d.amount) : undefined,
      owner: d.hubspot_owner_id ? owners.get(d.hubspot_owner_id) : undefined,
      created: d.createdate, updated: d.hs_lastmodifieddate, lastContacted: d.notes_last_contacted ?? undefined,
      familyId: portal.get(d.id as string), url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-3/${d.id}`,
    })),
    ownersShown: owners.size > 0,
    fetchedAt: new Date().toISOString(),
  });
}));
