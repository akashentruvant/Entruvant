// Reminders for the person calling, from HubSpot: their open tasks, their meetings in the next two weeks, and
// key dates (birthdays, anniversaries) of the contacts they own. Staff only. Read live, never stored.
//
// What is read, and what is not:
//   * Tasks: subject, due date, priority, and the names of the contacts on them. Never the task body.
//   * Meetings: title and start time.
//   * Key dates: only the contact properties named in HUBSPOT_KEY_DATES (e.g. "date_of_birth=Birthday,anniversary=Anniversary").
//     Off until that is set. Only the day and month go back to the browser, never the year.
//   * Notes are never read: they are free text, and turning them into to-dos needs the AI path, which stays off.
// Matched to HubSpot by the caller's email (their HubSpot user). Someone without a HubSpot user gets nothing.
import { asCaller, handler, json, UserError } from '../_shared/http.ts';
import { hs, HUBSPOT_PORTAL } from '../_shared/hubspot.ts';

const DAY = 86400000;
type Props = Record<string, string | null>;
const denied = (e: unknown) => [401, 403].includes((e as { status?: number }).status ?? 0);

Deno.serve(handler(async (req) => {
  const caller = asCaller(req);
  const { data: role } = await caller.rpc('my_role');
  if (role !== 'advisor') throw new UserError('Entruvant team only.', 403);
  const { data: u } = await caller.auth.getUser();
  const email = u.user?.email?.toLowerCase();
  if (!email) throw new UserError('Sign in again.', 401);

  const missing: string[] = [];
  let ownerId: string | undefined;
  try {
    const r = await hs('GET', `/crm/v3/owners?email=${encodeURIComponent(email)}&limit=10`);
    ownerId = (r.results ?? []).find((o: { email?: string }) => o.email?.toLowerCase() === email)?.id?.toString();
  } catch (e) { if (denied(e)) missing.push('owners'); else throw e; }
  const keyDatesOn = !!Deno.env.get('HUBSPOT_KEY_DATES');
  if (!ownerId) return json({ linked: false, tasks: [], meetings: [], keyDates: [], keyDatesOn, missing, fetchedAt: new Date().toISOString() });

  const now = Date.now();

  // Open tasks due in the next 30 days, or overdue.
  const tasks: { id: string; title: string; due?: string; priority?: string; type?: string; contacts: string[]; url: string }[] = [];
  try {
    const r = await hs('POST', '/crm/v3/objects/tasks/search', {
      filterGroups: [{ filters: [
        { propertyName: 'hubspot_owner_id', operator: 'EQ', value: ownerId },
        { propertyName: 'hs_task_status', operator: 'NEQ', value: 'COMPLETED' },
        { propertyName: 'hs_timestamp', operator: 'LTE', value: String(now + 30 * DAY) },
      ] }],
      properties: ['hs_task_subject', 'hs_timestamp', 'hs_task_priority', 'hs_task_type'],
      sorts: [{ propertyName: 'hs_timestamp', direction: 'ASCENDING' }], limit: 100,
    });
    const rows: (Props & { id: string })[] = (r.results ?? []).map((t: { id: string; properties: Props }) => ({ id: String(t.id), ...t.properties }));
    // Contact names on each task (names only).
    const names = new Map<string, string[]>();
    if (rows.length) {
      try {
        const a = await hs('POST', '/crm/v4/associations/tasks/contacts/batch/read', { inputs: rows.map((t) => ({ id: t.id })) });
        const byTask = new Map<string, string[]>();
        for (const x of a.results ?? []) byTask.set(String(x.from?.id), (x.to ?? []).map((t: { toObjectId: number }) => String(t.toObjectId)));
        const ids = [...new Set([...byTask.values()].flat())].slice(0, 100);
        if (ids.length) {
          const c = await hs('POST', '/crm/v3/objects/contacts/batch/read', { properties: ['firstname', 'lastname'], inputs: ids.map((id) => ({ id })) });
          const nm = new Map<string, string>((c.results ?? []).map((x: { id: string; properties: Props }) => [String(x.id), [x.properties.firstname, x.properties.lastname].filter(Boolean).join(' ')]));
          for (const [t, cs] of byTask) names.set(t, cs.map((id) => nm.get(id)).filter((n): n is string => !!n));
        }
      } catch { /* names are a nicety */ }
    }
    for (const t of rows) tasks.push({
      id: t.id, title: t.hs_task_subject || 'Task', due: t.hs_timestamp ?? undefined, priority: t.hs_task_priority ?? undefined, type: t.hs_task_type ?? undefined,
      contacts: names.get(t.id) ?? [], url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-27/${t.id}`,
    });
  } catch (e) { if (denied(e)) missing.push('tasks'); else throw e; }

  // Meetings in the next 14 days.
  const meetings: { id: string; title: string; start: string; url: string }[] = [];
  try {
    const r = await hs('POST', '/crm/v3/objects/meetings/search', {
      filterGroups: [{ filters: [
        { propertyName: 'hubspot_owner_id', operator: 'EQ', value: ownerId },
        { propertyName: 'hs_meeting_start_time', operator: 'BETWEEN', value: String(now), highValue: String(now + 14 * DAY) },
      ] }],
      properties: ['hs_meeting_title', 'hs_meeting_start_time'], sorts: [{ propertyName: 'hs_meeting_start_time', direction: 'ASCENDING' }], limit: 50,
    });
    for (const m of r.results ?? []) meetings.push({ id: String(m.id), title: m.properties.hs_meeting_title || 'Meeting', start: m.properties.hs_meeting_start_time,
      url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-47/${m.id}` });
  } catch (e) { if (denied(e)) missing.push('meetings'); else throw e; }

  // Key dates of the caller's own contacts in the next 30 days: day and month only.
  const keyDates: { id: string; who: string; kind: string; on: string; url: string }[] = [];
  const spec = (Deno.env.get('HUBSPOT_KEY_DATES') ?? '').split(',').map((x) => x.split('=').map((s) => s.trim())).filter(([p, l]) => /^[a-z0-9_]{1,60}$/.test(p ?? '') && l);
  for (const [prop, label] of spec) {
    try {
      const r = await hs('POST', '/crm/v3/objects/contacts/search', {
        filterGroups: [{ filters: [{ propertyName: 'hubspot_owner_id', operator: 'EQ', value: ownerId }, { propertyName: prop, operator: 'HAS_PROPERTY' }] }],
        properties: ['firstname', 'lastname', prop], limit: 200,
      });
      for (const c of r.results ?? []) {
        const v = c.properties[prop]; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v ?? '') ?? (/^\d+$/.test(v ?? '') ? /^(\d{4})-(\d{2})-(\d{2})/.exec(new Date(Number(v)).toISOString()) : null);
        if (!m) continue;
        const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
        let next = new Date(Date.UTC(today.getUTCFullYear(), Number(m[2]) - 1, Number(m[3])));
        if (next < today) next = new Date(Date.UTC(today.getUTCFullYear() + 1, Number(m[2]) - 1, Number(m[3])));
        if (next.getTime() - today.getTime() > 30 * DAY) continue;
        keyDates.push({ id: `${c.id}-${prop}`, who: [c.properties.firstname, c.properties.lastname].filter(Boolean).join(' ') || 'A contact', kind: label,
          on: next.toISOString().slice(0, 10), url: `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL}/record/0-1/${c.id}` });
      }
    } catch (e) { if (denied(e)) { if (!missing.includes('contacts')) missing.push('contacts'); } else throw e; }
  }
  keyDates.sort((a, b) => a.on.localeCompare(b.on));

  return json({ linked: true, tasks, meetings, keyDates, keyDatesOn: spec.length > 0, missing, fetchedAt: new Date().toISOString() });
}));
