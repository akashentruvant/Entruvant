// One HubSpot deal, everything about it, for the Entruvant team's console: the deal's details,
// its contacts and companies (all filled-in fields, with HubSpot's labels), and the activity on the
// deal and its contacts (notes, emails, calls, meetings, tasks). Read live, never stored in the portal.
// Staff only, after two-step verification.
import { admin, asCaller, handler, json, UserError } from '../_shared/http.ts';
import { hs, HUBSPOT_PORTAL } from '../_shared/hubspot.ts';

type Prop = { name: string; label: string; type: string; hidden?: boolean; groupName: string; options?: { value: string; label: string }[] };
type Field = { label: string; value: string };

const SKIP = new Set(['hs_object_id', 'hs_lastmodifieddate', 'hs_createdate', 'hs_object_source', 'hs_object_source_id', 'hs_object_source_label', 'hs_object_source_user_id', 'hs_all_owner_ids', 'hs_user_ids_of_all_owners', 'hs_all_accessible_team_ids', 'hs_all_team_ids', 'hs_pipeline', 'hs_was_imported', 'hs_is_closed', 'hs_is_closed_won', 'hs_is_open_count', 'hs_num_target_accounts', 'hs_object_source_detail_1', 'hs_object_source_detail_2', 'hs_object_source_detail_3', 'hs_updated_by_user_id', 'hs_created_by_user_id', 'hs_searchable_calculated_phone_number', 'hs_email_domain', 'hs_full_name_or_email', 'hs_registered_member', 'hs_membership_has_accessed_private_content']);

const text = (html?: string | null) => (html ?? '').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();

const defs = new Map<string, Map<string, Prop>>();
async function propsOf(type: string) {
  if (!defs.has(type)) {
    const r = await hs('GET', `/crm/v3/properties/${type}`);
    defs.set(type, new Map((r.results as Prop[]).filter((p) => !p.hidden && !SKIP.has(p.name)).map((p) => [p.name, p])));
  }
  return defs.get(type)!;
}

const owners = new Map<string, string>();
let ownersRead = false;
async function loadOwners() {
  if (ownersRead) return;
  ownersRead = true;
  try {
    const r = await hs('GET', '/crm/v3/owners?limit=100');
    for (const o of r.results ?? []) owners.set(String(o.id), [o.firstName, o.lastName].filter(Boolean).join(' ') || o.email);
  } catch { /* no owners permission */ }
}

function show(p: Prop, v: string, stages: Map<string, string>): string {
  if (/owner/i.test(p.label) && /^[\d;]+$/.test(v) && !/date/i.test(p.label)) return v.split(';').map((x) => owners.get(x) ?? 'Name hidden (HubSpot key needs owner permission)').join(', ');
  if (p.name === 'dealstage' || p.name === 'pipeline') return stages.get(v) ?? v;
  if (p.options?.length) return v.split(';').map((x) => p.options!.find((o) => o.value === x)?.label ?? x).join(', ');
  if (p.type === 'datetime' || p.type === 'date') {
    const d = new Date(/^\d+$/.test(v) ? Number(v) : v);
    return isNaN(+d) ? v : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  if (p.type === 'bool') return v === 'true' || v === 'True' ? 'Yes' : 'No';
  if (p.type === 'number' && /\.\d{3,}/.test(v)) return String(Math.round(Number(v) * 100) / 100);
  return v;
}

async function read(type: string, ids: string[], stages: Map<string, string>) {
  if (!ids.length) return [];
  const defsFor = await propsOf(type);
  const r = await hs('POST', `/crm/v3/objects/${type}/batch/read`, { properties: [...defsFor.keys()], inputs: ids.slice(0, 50).map((id) => ({ id })) });
  return (r.results ?? []).map((o: { id: string; properties: Record<string, string | null> }) => {
    const fields: Field[] = [];
    for (const [k, v] of Object.entries(o.properties)) {
      const p = defsFor.get(k);
      if (p && v !== null && v !== '') fields.push({ label: p.label, value: show(p, v, stages) });
    }
    return { id: String(o.id), properties: o.properties, fields };
  });
}

async function assoc(from: string, id: string, to: string): Promise<string[]> {
  try {
    const r = await hs('GET', `/crm/v4/objects/${from}/${id}/associations/${to}?limit=100`);
    return (r.results ?? []).map((x: { toObjectId: number }) => String(x.toObjectId));
  } catch { return []; }
}

const ACTIVITY: Record<string, { props: string[]; kind: string; title: (p: Record<string, string | null>) => string; body: (p: Record<string, string | null>) => string }> = {
  notes: { kind: 'Note', props: ['hs_note_body', 'hs_timestamp'], title: () => 'Note', body: (p) => text(p.hs_note_body) },
  emails: { kind: 'Email', props: ['hs_email_subject', 'hs_email_text', 'hs_email_html', 'hs_email_direction', 'hs_timestamp', 'hs_email_from_email', 'hs_email_to_email'],
    title: (p) => `${p.hs_email_direction === 'INCOMING_EMAIL' ? 'Email from' : 'Email to'} ${p.hs_email_direction === 'INCOMING_EMAIL' ? p.hs_email_from_email ?? '' : p.hs_email_to_email ?? ''}: ${p.hs_email_subject ?? ''}`,
    body: (p) => text(p.hs_email_text || p.hs_email_html) },
  calls: { kind: 'Call', props: ['hs_call_title', 'hs_call_body', 'hs_call_duration', 'hs_timestamp'], title: (p) => p.hs_call_title || 'Call', body: (p) => text(p.hs_call_body) },
  meetings: { kind: 'Meeting', props: ['hs_meeting_title', 'hs_meeting_body', 'hs_meeting_start_time', 'hs_timestamp'], title: (p) => p.hs_meeting_title || 'Meeting', body: (p) => text(p.hs_meeting_body) },
  tasks: { kind: 'Task', props: ['hs_task_subject', 'hs_task_body', 'hs_task_status', 'hs_timestamp'], title: (p) => `${p.hs_task_subject || 'Task'}${p.hs_task_status === 'COMPLETED' ? ' (done)' : ''}`, body: (p) => text(p.hs_task_body) },
};

Deno.serve(handler(async (req) => {
  const { data: role } = await asCaller(req).rpc('my_role');
  if (role !== 'advisor') throw new UserError('Entruvant team only.', 403);
  const { dealId } = await req.json();
  if (!/^\d+$/.test(String(dealId))) throw new UserError('Unknown deal.');

  await loadOwners();
  const stages = new Map<string, string>();
  const pipes = (await hs('GET', '/crm/v3/pipelines/deals')).results ?? [];
  for (const p of pipes) { stages.set(p.id, p.label); for (const s of p.stages) stages.set(s.id, s.label); }

  const [deal] = await read('deals', [String(dealId)], stages).catch(() => []);
  if (!deal) throw new UserError('That deal is no longer in HubSpot.');

  const [contactIds, companyIds] = await Promise.all([assoc('deals', dealId, 'contacts'), assoc('deals', dealId, 'companies')]);
  const [contacts, companies] = await Promise.all([read('contacts', contactIds, stages), read('companies', companyIds, stages)]);

  // Activity logged on the deal or on any of its contacts, newest first, without duplicates.
  const missing: string[] = [];
  const activity: { id: string; kind: string; at: string; title: string; body: string }[] = [];
  await Promise.all(Object.entries(ACTIVITY).map(async ([type, a]) => {
    try {
      const ids = new Set(await assoc('deals', dealId, type));
      for (const c of contactIds.slice(0, 10)) for (const x of await assoc('contacts', c, type)) ids.add(x);
      if (!ids.size) return;
      const r = await hs('POST', `/crm/v3/objects/${type}/batch/read`, { properties: a.props, inputs: [...ids].slice(0, 100).map((id) => ({ id })) });
      for (const o of r.results ?? []) {
        const p = o.properties;
        activity.push({ id: `${type}-${o.id}`, kind: a.kind, at: p.hs_timestamp ?? p.hs_meeting_start_time ?? o.createdAt, title: a.title(p).trim(), body: a.body(p).slice(0, 4000) });
      }
    } catch { missing.push(a.kind.toLowerCase() + 's'); }
  }));
  activity.sort((x, y) => String(y.at).localeCompare(String(x.at)));

  const { data: link } = await admin().from('hubspot_links').select('family_id').or(`source_deal_id.eq.${dealId},deal_id.eq.${dealId}`).maybeSingle();
  const name = (c: { properties: Record<string, string | null> }) => [c.properties.firstname, c.properties.lastname].filter(Boolean).join(' ') || c.properties.email || 'Unnamed contact';

  return json({
    id: deal.id,
    name: deal.properties.dealname ?? 'Untitled',
    pipeline: stages.get(deal.properties.pipeline ?? '') ?? '',
    stage: stages.get(deal.properties.dealstage ?? '') ?? '',
    amount: deal.properties.amount ? Number(deal.properties.amount) : undefined,
    fields: deal.fields,
    contacts: contacts.map((c) => ({ id: c.id, name: name(c), email: c.properties.email ?? undefined, phone: c.properties.phone ?? c.properties.mobilephone ?? undefined, title: c.properties.jobtitle ?? undefined, fields: c.fields, url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-1/${c.id}` })),
    companies: companies.map((c) => ({ id: c.id, name: c.properties.name ?? 'Unnamed company', domain: c.properties.domain ?? undefined, fields: c.fields, url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-2/${c.id}` })),
    activity,
    activityHidden: missing,
    familyId: link?.family_id,
    url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-3/${deal.id}`,
    fetchedAt: new Date().toISOString(),
  });
}));
