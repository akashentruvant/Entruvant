import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SupabaseBackend } from './supabase';

// The privacy promises, checked against the LIVE database through the same code the portal uses.
// Creates throwaway accounts and data, runs the checks, then deletes everything it made.
// Run: scripts/test-live.sh (needs the project URL, anon key and service key in the environment).

declare const process: { env: Record<string, string | undefined> };
const URL_ = process.env.LIVE_SUPABASE_URL;
const ANON = process.env.LIVE_SUPABASE_ANON_KEY;
const SERVICE = process.env.LIVE_SUPABASE_SERVICE_KEY;
const run = Boolean(URL_ && ANON && SERVICE);

const tag = `t${Date.now().toString(36)}`;
const PW = `Test-${tag}-password!`;
const mail = (who: string) => `${who}.${tag}@example.com`;

let admin: SupabaseClient;
const ids: Record<string, string> = {};
const created: string[] = [];

async function user(key: string, profile: Record<string, unknown>) {
  const { data, error } = await admin.auth.admin.createUser({ email: mail(key), password: PW, email_confirm: true });
  if (error) throw error;
  ids[key] = data.user!.id;
  created.push(data.user!.id);
  const p = await admin.from('profiles').insert({ id: data.user!.id, email: mail(key), status: 'active', ...profile });
  if (p.error) throw p.error;
}

async function as(key: string) {
  const b = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
  await b.signIn(mail(key), PW);
  return b;
}

describe.skipIf(!run)('live database privacy', () => {
  beforeAll(async () => {
    admin = createClient(URL_!, SERVICE!, { auth: { persistSession: false } });
    await user('advA', { name: `Advisor A ${tag}`, role: 'advisor' });
    await user('advB', { name: `Advisor B ${tag}`, role: 'advisor' });
    const partner = (await admin.from('partners').insert({ name: `Partner ${tag}` }).select().single()).data!;
    ids.partner = partner.id;
    const cohort = (await admin.from('cohorts').insert({ partner_id: partner.id, name: `Cohort ${tag}`, season: 'Test', seats: 10 }).select().single()).data!;
    ids.cohort = cohort.id;
    const fx = (await admin.from('families').insert({ name: `Family X ${tag}`, advisor_id: ids.advA, partner_id: partner.id, cohort_id: cohort.id }).select().single()).data!;
    const fy = (await admin.from('families').insert({ name: `Family Y ${tag}`, advisor_id: ids.advB }).select().single()).data!;
    ids.fx = fx.id;
    ids.fy = fy.id;
    await user('m1', { name: `Member One ${tag}`, role: 'family', family_id: fx.id });
    await user('m2', { name: `Member Two ${tag}`, role: 'family', family_id: fx.id });
    await user('y1', { name: `Other Family ${tag}`, role: 'family', family_id: fy.id });
    await user('cef', { name: `Partner User ${tag}`, role: 'partner', partner_id: partner.id });
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    const fam = [ids.fx, ids.fy].filter(Boolean);
    const { data: objs } = await admin.storage.from('documents').list(ids.fx);
    if (objs?.length) await admin.storage.from('documents').remove(objs.map((o) => `${ids.fx}/${o.name}`));
    for (const t of ['lesson_progress', 'answers', 'ratings', 'messages', 'tasks', 'documents', 'audit_events']) {
      await admin.from(t).delete().in('family_id', fam);
    }
    const people = (await admin.from('profiles').select('id').in('family_id', fam)).data?.map((p) => p.id) ?? [];
    const all = [...new Set([...created, ...people])];
    await admin.from('audit_events').delete().in('actor_id', all);
    await admin.from('invitations').delete().in('user_id', all);
    await admin.from('introductions').delete().eq('partner_id', ids.partner);
    await admin.from('outbox').delete().like('payload->>family', `%${tag}%`);
    await admin.from('profiles').update({ family_id: null }).eq('role', 'advisor').in('id', all);
    await admin.from('profiles').delete().in('id', all).neq('role', 'advisor');
    await admin.from('families').delete().in('id', fam);
    await admin.from('profiles').delete().in('id', all);
    await admin.from('cohorts').delete().eq('id', ids.cohort);
    await admin.from('partners').delete().eq('id', ids.partner);
    for (const id of all) await admin.auth.admin.deleteUser(id);
  }, 120_000);

  it('signs in active members and refuses wrong passwords', async () => {
    const b = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    await expect(b.signIn(mail('m1'), 'wrong-password')).rejects.toThrow();
    const m1 = await as('m1');
    expect(m1.currentSession()?.user.familyId).toBe(ids.fx);
  });

  it('invitation: advisor invites, code works once, the new member gets their stage tasks', async () => {
    const a = await as('advA');
    const inv = await a.inviteMember(ids.fx, `Invitee ${tag}`, mail('inv'), 'Daughter');
    expect(inv.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const anon = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    expect(await anon.lookupInvitation(inv.code)).toMatchObject({ email: mail('inv') });
    const s = await anon.acceptInvitation(inv.code, 'a-long-password-1');
    expect(s.user.status).toBe('active');
    await expect(new SupabaseBackend(URL_!, ANON!, { persistSession: false }).acceptInvitation(inv.code, 'a-long-password-1')).rejects.toThrow();
    const mine = (await anon.tasks(ids.fx)).filter((t) => t.assigneeId === s.user.id);
    expect(mine.length).toBeGreaterThan(0);
    expect((await a.activity(ids.fx)).some((e) => e.action === 'invited_member')).toBe(true);
  }, 60_000);

  it('another advisor cannot invite into a family they do not advise', async () => {
    const b = await as('advB');
    await expect(b.inviteMember(ids.fx, 'Intruder', mail('intruder'), '')).rejects.toThrow(/access/i);
  });

  it('answers: three sharing levels; "only me" is hidden even from the advisor; advisor reads are logged', async () => {
    const m1 = await as('m1');
    await m1.saveAnswer('q01', 'private thought', 'advisor');
    await m1.saveAnswer('q02', 'shared thought', 'family');
    await m1.saveAnswer('q03', 'only mine', 'me');
    const m2 = await as('m2');
    expect((await m2.answers(ids.fx)).map((x) => x.text)).toEqual(['shared thought']);
    const a = await as('advA');
    expect((await a.answers(ids.fx)).map((x) => x.text).sort()).toEqual(['private thought', 'shared thought']);
    expect((await m1.answers(ids.fx)).length).toBe(3);
    expect((await m1.accessLog()).some((e) => e.action === 'viewed_answers')).toBe(true);
  });

  it('other families, other advisors, partners see none of it', async () => {
    const y = await as('y1');
    expect(await y.documents(ids.fx)).toEqual([]);
    expect(await y.messages(ids.fx)).toEqual([]);
    await expect(y.answers(ids.fx)).rejects.toThrow();
    const b = await as('advB');
    await expect(b.answers(ids.fx)).rejects.toThrow();
    await expect(b.family(ids.fx)).rejects.toThrow();
    const p = await as('cef');
    await expect(p.answers(ids.fx)).rejects.toThrow();
    expect(await p.documents(ids.fx)).toEqual([]);
    expect(await p.messages(ids.fx)).toEqual([]);
  });

  it('ratings are private to the person and their advisor', async () => {
    const m1 = await as('m1');
    await m1.saveRating('faith', 7, 9);
    expect(await (await as('m2')).ratings(ids.fx)).toEqual([]);
    expect((await (await as('advA')).ratings(ids.fx)).length).toBe(1);
  });

  it('files: a private upload is stored, downloadable by its author and the advisor only', async () => {
    const m1 = await as('m1');
    const data = `data:text/plain;base64,${btoa('hello from a test')}`;
    const d = await m1.uploadDocument('Private file', { name: 'note.txt', type: 'text/plain', size: 17, data }, false);
    expect(d.file?.data).toMatch(/^https:/);
    expect(await (await fetch(d.file!.data)).text()).toBe('hello from a test');
    expect(await (await as('m2')).documents(ids.fx)).toEqual([]);
    const adv = (await (await as('advA')).documents(ids.fx))[0];
    expect(adv.file?.data).toMatch(/^https:/);
    // The other family cannot even list the family's files, let alone download them.
    const y = await as('y1');
    const { data: listed } = await y.sb.storage.from('documents').list(ids.fx);
    expect(listed ?? []).toEqual([]);
    const { data: listedM2 } = await (await as('m2')).sb.storage.from('documents').list(ids.fx);
    expect(listedM2 ?? []).toEqual([]);
  }, 60_000);

  it('drafts stay with the advisor until published', async () => {
    const a = await as('advA');
    const d = await a.saveDocument({ familyId: ids.fx, title: 'Draft Snapshot', body: 'x', kind: 'snapshot' });
    const m2 = await as('m2');
    expect((await m2.documents(ids.fx)).map((x) => x.title)).not.toContain('Draft Snapshot');
    await a.publishDocument(d.id);
    expect((await m2.documents(ids.fx)).map((x) => x.title)).toContain('Draft Snapshot');
  });

  it('private threads are private; family thread is shared', async () => {
    const m1 = await as('m1');
    await m1.sendMessage(ids.fx, 'to the family');
    await m1.sendMessage(ids.fx, 'just to my advisor', ids.m1);
    const m2 = await as('m2');
    expect((await m2.messages(ids.fx)).map((m) => m.body)).toContain('to the family');
    await expect(m2.messages(ids.fx, ids.m1)).rejects.toThrow();
    expect((await (await as('advA')).messages(ids.fx, ids.m1)).map((m) => m.body)).toEqual(['just to my advisor']);
  });

  it('stage changes create tasks and are logged; members cannot rewrite advisor tasks', async () => {
    const a = await as('advA');
    await a.setStage(ids.fx, 'discovery');
    const m1 = await as('m1');
    const t = (await m1.tasks(ids.fx)).find((x) => x.templateKey === 'disc-book')!;
    expect(t).toBeTruthy();
    await m1.setTaskDone(t.id, true);
    const { error } = await m1.sb.from('tasks').update({ title: 'rewritten' }).eq('id', t.id);
    expect(error).not.toBeNull();
    expect((await a.activity(ids.fx)).some((e) => e.action === 'changed_stage')).toBe(true);
  });

  it('partners get totals and stages only', async () => {
    const p = await as('cef');
    const [s] = await p.cohortSummaries();
    expect(s.registered).toBe(1);
    const fams = await p.partnerFamilies();
    expect(fams).toHaveLength(1);
    expect(Object.keys(fams[0]).sort()).toEqual(['familyName', 'since', 'stage']);
    const intro = await p.submitIntroduction({ familyName: `Intro ${tag}`, contactName: 'C', contactEmail: mail('c'), note: '', cohortId: ids.cohort });
    expect(intro.status).toBe('received');
  });

  it('nobody can rewrite or forge the activity log', async () => {
    const a = await as('advA');
    const { error: e1 } = await a.sb.from('audit_events').update({ actor_name: 'x' }).eq('family_id', ids.fx);
    const { error: e2 } = await a.sb.from('audit_events').insert({ actor_id: ids.advA, actor_name: 'x', action: 'signed_in' });
    expect(e1).not.toBeNull();
    expect(e2).not.toBeNull();
  });

  it('signed-out visitors and public sign-up get nothing', async () => {
    const anon = createClient(URL_!, ANON!, { auth: { persistSession: false } });
    expect((await anon.from('families').select('*')).data ?? []).toEqual([]);
    const { error } = await anon.auth.signUp({ email: mail('signup'), password: 'a-long-password-1' });
    expect(error).not.toBeNull();
  });
});
