// HubSpot's deal pipelines as HubSpot holds them, for the Entruvant team's console.
// Any pipeline can be shown; with none chosen, the one holding the most deals.
// Staff only, after two-step verification (the database decides: my_role() is empty until then).
// Read-only: names, stages, owners and dates. Nothing from the portal is added to it.
import { admin, asCaller, handler, json, UserError } from '../_shared/http.ts';
import { hs, HUBSPOT_PORTAL } from '../_shared/hubspot.ts';

Deno.serve(handler(async (req) => {
  const { data: role } = await asCaller(req).rpc('my_role');
  if (role !== 'advisor') throw new UserError('Entruvant team only.', 403);

  const body = await req.json().catch(() => ({}));
  const all = ((await hs('GET', '/crm/v3/pipelines/deals')).results ?? []) as { id: string; label: string; displayOrder: number; stages: { id: string; label: string; displayOrder: number }[] }[];
  if (!all.length) throw new UserError('No deal pipelines in HubSpot.');

  // Deal count per pipeline, to label the choices and pick the default.
  const counts = new Map<string, number>();
  await Promise.all(all.map(async (p) => {
    const r = await hs('POST', '/crm/v3/objects/deals/search', { filterGroups: [{ filters: [{ propertyName: 'pipeline', operator: 'EQ', value: p.id }] }], limit: 1 });
    counts.set(p.id, r.total ?? 0);
  }));
  const chosen = all.find((p) => p.id === body.pipelineId) ?? [...all].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))[0];

  const deals: Record<string, string | null>[] = [];
  let after: string | undefined;
  do {
    const r = await hs('POST', '/crm/v3/objects/deals/search', {
      filterGroups: [{ filters: [{ propertyName: 'pipeline', operator: 'EQ', value: chosen.id }] }],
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

  const { data: links } = await admin().from('hubspot_links').select('family_id, deal_id, source_deal_id');
  const portal = new Map((links ?? []).flatMap((l) => [[l.deal_id, l.family_id], [l.source_deal_id, l.family_id]]).filter(([k]) => k));

  return json({
    pipelines: all.sort((a, b) => a.displayOrder - b.displayOrder).map((p) => ({ id: p.id, label: p.label, count: counts.get(p.id) ?? 0 })),
    pipelineId: chosen.id,
    stages: [...chosen.stages].sort((a, b) => a.displayOrder - b.displayOrder).map(({ id, label }) => ({ id, label })),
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
