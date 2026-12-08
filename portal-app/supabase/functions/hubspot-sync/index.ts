// Delivers the portal's outbox to HubSpot. Run every five minutes by pg_cron (see migration 0005).
// Each family becomes a company plus a deal in the "Family Journey" pipeline; each member a contact
// linked to both. Only names, emails and journey stages are sent. Nothing a family writes, rates or
// uploads ever goes to HubSpot.
import { admin, handler, json, UserError } from '../_shared/http.ts';

const API = 'https://api.hubapi.com';
const PIPELINE = '975740801'; // "Family Journey", created 8 Dec 2026
const STAGE: Record<string, string> = {
  snapshot: '1510539638', discovery: '1510539639', cornerstone: '1510539640', blueprint: '1510539641',
  academy: '1510539642', mantle: '1510539643', cadence: '1510539644',
};
const MAX_ATTEMPTS = 5;

type Row = { id: number; kind: string; payload: Record<string, string | undefined>; attempts: number };
type Db = ReturnType<typeof admin>;

async function hs(method: string, path: string, body?: unknown) {
  const token = Deno.env.get('HUBSPOT_TOKEN');
  if (!token) throw new Error('HUBSPOT_TOKEN is not set');
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`HubSpot ${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

const link = (from: string, fromId: string, to: string, toId: string) =>
  hs('PUT', `/crm/v4/objects/${from}/${fromId}/associations/default/${to}/${toId}`);

async function upsertContact(email: string, name = '') {
  const [first, ...rest] = name.trim().split(/\s+/);
  const properties: Record<string, string> = { email };
  if (first) properties.firstname = first;
  if (rest.length) properties.lastname = rest.join(' ');
  const r = await hs('POST', '/crm/v3/objects/contacts/batch/upsert', { inputs: [{ idProperty: 'email', id: email, properties }] });
  return String(r.results[0].id);
}

async function familyOf(db: Db, p: Row['payload']) {
  const q = db.from('families').select('id, name, stage');
  const { data } = p.family_id ? await q.eq('id', p.family_id).maybeSingle() : await q.eq('name', p.family ?? '').maybeSingle();
  return data as { id: string; name: string; stage: string } | null;
}

/** The family's company and deal in HubSpot, created on first use. */
async function ensureFamily(db: Db, fam: { id: string; name: string; stage: string }) {
  const { data: l } = await db.from('hubspot_links').select('*').eq('family_id', fam.id).maybeSingle();
  let company = l?.company_id as string | undefined;
  let deal = l?.deal_id as string | undefined;
  if (!company) company = String((await hs('POST', '/crm/v3/objects/companies', { properties: { name: fam.name } })).id);
  if (!deal) {
    deal = String((await hs('POST', '/crm/v3/objects/deals', {
      properties: { dealname: `${fam.name}: journey`, pipeline: PIPELINE, dealstage: STAGE[fam.stage] },
    })).id);
    await link('deals', deal, 'companies', company);
  }
  if (company !== l?.company_id || deal !== l?.deal_id) {
    const up = await db.from('hubspot_links').upsert({ family_id: fam.id, company_id: company, deal_id: deal, updated_at: new Date().toISOString() });
    if (up.error) throw up.error;
  }
  return { company, deal };
}

/** Families named "TEST ..." are for trying the portal out and never go to HubSpot. */
const isTest = (name?: string) => /^test\b/i.test((name ?? '').trim());

async function deliver(db: Db, row: Row) {
  const p = row.payload;
  if (isTest(p.family)) return;
  switch (row.kind) {
    case 'family.created':
    case 'family.stage_changed': {
      const fam = await familyOf(db, p);
      if (!fam || isTest(fam.name)) return; // deleted or a test family: nothing to send
      const { deal } = await ensureFamily(db, fam);
      // Always the family's current stage, so late or repeated deliveries cannot move it backwards.
      await hs('PATCH', `/crm/v3/objects/deals/${deal}`, { properties: { dealstage: STAGE[fam.stage] } });
      return;
    }
    case 'member.invited':
    case 'member.joined': {
      if (!p.email) return;
      const owner = await familyOf(db, p);
      if (owner && isTest(owner.name)) return;
      const contact = await upsertContact(p.email, p.name);
      const fam = await familyOf(db, p);
      if (!fam) return;
      const { company, deal } = await ensureFamily(db, fam);
      await link('contacts', contact, 'companies', company);
      await link('contacts', contact, 'deals', deal);
      return;
    }
    case 'introduction.received':
      if (p.email) await upsertContact(p.email, p.contact);
      return;
    default:
      return; // unknown kinds are marked sent so they never block the queue
  }
}

Deno.serve(handler(async (req) => {
  const secret = Deno.env.get('SYNC_SECRET');
  if (!secret || req.headers.get('x-sync-secret') !== secret) throw new UserError('Not allowed.', 401);

  const db = admin();
  const { data: rows, error } = await db.from('outbox').select('id, kind, payload, attempts')
    .eq('status', 'pending').order('id').limit(50);
  if (error) throw error;

  let sent = 0, failed = 0;
  for (const row of (rows ?? []) as Row[]) {
    try {
      await deliver(db, row);
      await db.from('outbox').update({ status: 'sent', attempts: row.attempts + 1, last_error: null }).eq('id', row.id);
      sent++;
    } catch (e) {
      const attempts = row.attempts + 1;
      await db.from('outbox').update({
        status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending', attempts, last_error: String((e as Error).message ?? e).slice(0, 500),
      }).eq('id', row.id);
      failed++;
      console.error('hubspot-sync', row.id, row.kind, e);
    }
  }
  return json({ sent, failed });
}));
