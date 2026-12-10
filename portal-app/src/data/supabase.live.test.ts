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

// Authenticator-app codes (RFC 6238), so the tests can do two-step verification like a person would.
const secrets: Record<string, string> = {};
async function totp(secret: string, at = Date.now()) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of secret.replace(/=+$/, '').toUpperCase()) bits += alpha.indexOf(ch).toString(2).padStart(5, '0');
  const key = new Uint8Array(Math.floor(bits.length / 8)).map((_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  const counter = new DataView(new ArrayBuffer(8));
  counter.setUint32(4, Math.floor(at / 1000 / 30));
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, counter.buffer));
  const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, '0');
}

async function as(key: string) {
  const b = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
  const s = await b.signIn(mail(key), PW);
  if (s.pending === 'two-step-setup') {
    const setup = await b.startTwoStepSetup();
    secrets[key] = setup.secret;
    await b.verifyTwoStep(await totp(setup.secret), setup.factorId);
  } else if (s.pending === 'two-step') {
    await b.verifyTwoStep(await totp(secrets[key]));
  }
  return b;
}

describe.skipIf(!run)('live database privacy', () => {
  beforeAll(async () => {
    // Run only through scripts/test-live.sh, which pauses the HubSpot sync for the whole run.
    if (process.env.LIVE_SYNC_PAUSED !== '1') throw new Error('Run the live tests with scripts/test-live.sh: it pauses the HubSpot sync first.');
    admin = createClient(URL_!, SERVICE!, { auth: { persistSession: false } });
    await user('advA', { name: `Advisor A ${tag}`, role: 'advisor' });
    await user('advB', { name: `Advisor B ${tag}`, role: 'advisor' });
    const partner = (await admin.from('partners').insert({ name: `Partner ${tag}` }).select().single()).data!;
    ids.partner = partner.id;
    const cohort = (await admin.from('cohorts').insert({ partner_id: partner.id, name: `Cohort ${tag}`, season: 'Test', seats: 10 }).select().single()).data!;
    ids.cohort = cohort.id;
    const fx = (await admin.from('families').insert({ name: `TEST Family X ${tag}`, advisor_id: ids.advA, partner_id: partner.id, cohort_id: cohort.id }).select().single()).data!;
    const fy = (await admin.from('families').insert({ name: `TEST Family Y ${tag}`, advisor_id: ids.advB }).select().single()).data!;
    ids.fx = fx.id;
    ids.fy = fy.id;
    await user('m1', { name: `Member One ${tag}`, role: 'family', family_id: fx.id });
    await user('m2', { name: `Member Two ${tag}`, role: 'family', family_id: fx.id });
    await user('y1', { name: `Other Family ${tag}`, role: 'family', family_id: fy.id });
    await user('cef', { name: `Partner User ${tag}`, role: 'partner', partner_id: partner.id });
    await user('r1', { name: `Reset Member ${tag}`, role: 'family', family_id: fy.id });
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    const fam = [ids.fx, ids.fy].filter(Boolean);
    const { data: objs } = await admin.storage.from('documents').list(ids.fx);
    if (objs?.length) await admin.storage.from('documents').remove(objs.map((o) => `${ids.fx}/${o.name}`));
    await admin.from('password_reset_requests').delete().like('email', `%${tag}%`);
    await admin.from('deletion_requests').delete().like('requester_name', `%${tag}%`);
    for (const t of ['travel_requests', 'giving_strategies', 'dd_requests', 'lesson_progress', 'answers', 'ratings', 'messages', 'tasks', 'documents', 'audit_events']) {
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

  it('a document written for one member reaches only them and the advisor', async () => {
    const a = await as('advA');
    const d = await a.saveDocument({ familyId: ids.fx, title: 'For m1 only', body: 'x', kind: 'discovery', forUserId: ids.m1 });
    await a.publishDocument(d.id);
    expect((await (await as('m1')).documents(ids.fx)).map((x) => x.title)).toContain('For m1 only');
    expect((await (await as('m2')).documents(ids.fx)).map((x) => x.title)).not.toContain('For m1 only');
    expect((await a.documents(ids.fx)).map((x) => x.title)).toContain('For m1 only');
    await expect(a.saveDocument({ familyId: ids.fx, title: 'Outsider', body: 'x', kind: 'discovery', forUserId: ids.y1 })).rejects.toThrow();
  });

  it('versions and folders: a revision keeps the last version and its file; folders show only what each person may read', async () => {
    const a = await as('advA');
    const pdf = (text: string) => ({ name: `${text}.pdf`, type: 'application/pdf', size: 20, data: `data:application/pdf;base64,${btoa(`%PDF-1.4 ${text}`)}` });
    const folders = await a.documentFolders(ids.fx);
    expect(folders.map((f) => f.name)).toEqual(['Your journey', 'Giving', 'Agreements and legal', 'Family records']);
    const priv = await a.saveFolder({ familyId: ids.fx, name: 'For m1' });
    const d = await a.saveDocument({ familyId: ids.fx, title: 'Priority actions', body: 'first', kind: 'discovery', forUserId: ids.m1, folderId: priv.id, file: pdf('v1') });
    await a.publishDocument(d.id);
    const v2 = await a.saveDocument({ ...d, familyId: ids.fx, body: 'second', file: pdf('v2') });
    expect(v2.version).toBe(2);
    await expect(a.saveDocument({ ...v2, familyId: ids.fx, forUserId: ids.m2 })).rejects.toThrow();
    await expect(a.deleteFolder(priv.id)).rejects.toThrow();

    const m1 = await as('m1');
    const hist = await m1.documentHistory(d.id);
    expect(hist.map((v) => [v.version, v.body])).toEqual([[1, 'first']]);
    expect(hist[0].file?.data).toMatch(/^https:/);
    expect((await fetch(hist[0].file!.data)).ok).toBe(true);
    expect((await m1.documentFolders(ids.fx)).map((f) => f.name)).toContain('For m1');
    await expect(m1.saveFolder({ familyId: ids.fx, name: 'Mine' })).rejects.toThrow();
    await expect(m1.fileDocument(d.id, null)).rejects.toThrow();

    const m2 = await as('m2');
    expect((await m2.documentFolders(ids.fx)).map((f) => f.name)).not.toContain('For m1');
    await expect(m2.documentHistory(d.id)).rejects.toThrow();
    const { data: dl } = await m2.sb.storage.from('documents').createSignedUrl(hist[0].file!.data.split('/documents/')[1]?.split('?')[0] ?? 'x', 60);
    expect(dl).toBeNull();

    const y1 = await as('y1');
    await expect(y1.documentFolders(ids.fx)).rejects.toThrow();
    const b = await as('advB');
    await expect(b.saveFolder({ familyId: ids.fx, name: 'x' })).rejects.toThrow();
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

  it('task board: members move and tick, comment and read checklists; other families and advisors see none of it', async () => {
    const a = await as('advA');
    const t = (await a.tasks(ids.fx)).find((x) => x.templateKey === 'disc-book')!;
    const task = await a.addTask(ids.fx, `Board task ${tag}`, undefined, undefined, 'high');
    expect(task.priority).toBe('high');
    const item = await a.addTaskItem(task.id, 'First step');
    const m1 = await as('m1');
    const moved = await m1.updateTask(task.id, { status: 'doing', position: 1 });
    expect(moved.status).toBe('doing');
    expect(moved.done).toBe(false);
    expect((await m1.updateTask(task.id, { status: 'done' })).done).toBe(true);
    await m1.setTaskItemDone(item.id, true);
    await expect(m1.updateTask(task.id, { priority: 'low' })).rejects.toThrow();
    await expect(m1.addTaskItem(task.id, 'sneaky')).rejects.toThrow();
    await m1.addTaskComment(task.id, 'Done, thank you');
    const m2 = await as('m2');
    const seen = (await m2.tasks(ids.fx)).find((x) => x.id === task.id)!;
    expect(seen.checklist.map((i) => i.done)).toEqual([true]);
    expect(seen.commentCount).toBe(1);
    expect((await m2.taskComments(task.id))[0].authorName).toContain('Member One');
    const { error } = await m2.sb.from('task_comments').update({ body: 'changed' }).eq('task_id', task.id);
    expect(error).not.toBeNull();
    expect((await a.taskComments(task.id)).length).toBe(1);
    expect((await a.allTasks()).some((x) => x.id === task.id)).toBe(true);
    const y1 = await as('y1');
    expect((await y1.sb.from('task_comments').select('id')).data).toEqual([]);
    expect((await y1.sb.from('task_items').select('id')).data).toEqual([]);
    await expect(y1.addTaskComment(t.id, 'x')).rejects.toThrow();
    const b = await as('advB');
    expect((await b.sb.from('task_comments').select('id')).data).toEqual([]);
    expect((await b.allTasks()).some((x) => x.familyId === ids.fx)).toBe(false);
    expect((await b.team()).length).toBeGreaterThanOrEqual(2);
    await expect(m1.team()).rejects.toThrow();
  });

  it('giving: the Giving advisor sees giving only; families never see drafts; due diligence stays with who may see it', async () => {
    await admin.from('families').update({ giving_advisor_id: ids.advB }).eq('id', ids.fx);
    const a = await as('advA');
    const g = await a.saveGivingStrategy({ familyId: ids.fx, title: `Giving ${tag}`, purpose: 'We give so that…', principles: 'Together: As a family.' });
    const e1 = await a.saveGivingArea({ strategyId: g.id, name: 'Education', percent: 60 });
    await a.saveGivingArea({ strategyId: g.id, name: 'Hunger', percent: 30 });
    const m1 = await as('m1');
    expect(await m1.givingStrategies(ids.fx)).toEqual([]);
    await expect(a.shareGivingStrategy(g.id)).rejects.toThrow(/90 percent/);
    await a.saveGivingArea({ ...e1, percent: 70 });
    await a.shareGivingStrategy(g.id);
    const seen = await m1.givingStrategies(ids.fx);
    expect(seen.map((x) => x.status)).toEqual(['shared']);
    expect(seen[0].areas.map((x) => x.percent)).toEqual([70, 30]);
    await m1.reviewGivingStrategy(g.id, 'changes');
    await m1.addGivingComment(g.id, 'More for hunger', { [e1.id]: 50 });
    await expect(a.saveGivingArea({ ...e1, percent: 10 })).rejects.toThrow();
    // The Giving advisor works on giving, and sees nothing else of the family.
    const b = await as('advB');
    expect((await b.givingFamilies()).some((f) => f.id === ids.fx)).toBe(true);
    expect((await b.givingReviews(g.id))[0].decision).toBe('changes');
    expect((await b.givingComments(g.id))[0].split).toEqual({ [e1.id]: 50 });
    expect(await b.tasks(ids.fx)).toEqual([]);
    expect((await b.sb.from('answers').select('id').eq('family_id', ids.fx)).data).toEqual([]);
    expect((await b.sb.from('messages').select('id').eq('family_id', ids.fx)).data).toEqual([]);
    const v2 = await b.newGivingDraft(g.id);
    expect((await m1.givingStrategies(ids.fx)).map((x) => x.id)).not.toContain(v2);
    // Due diligence: private to the requester and staff unless shared with the family.
    const r = await m1.requestDueDiligence({ organisation: `Org ${tag}`, location: '', website: '', considering: '', areas: ['Safeguarding'], timing: 'standard', shareWith: 'me', note: '' });
    const m2 = await as('m2');
    expect(await m2.ddRequests(ids.fx)).toEqual([]);
    await expect(m1.updateDueDiligence(r.id, { view: 'self-approved' })).rejects.toThrow();
    await b.updateDueDiligence(r.id, { stage: 'research', findings: [{ area: 'Safeguarding', rating: 'strong', note: 'Policies in place.' }] });
    await expect(m1.updateDueDiligence(r.id, { stage: 'withdrawn' })).rejects.toThrow(/until research starts/);
    expect((await m1.ddRequests(ids.fx))[0].findings[0].rating).toBe('strong');
    const y1 = await as('y1');
    for (const t of ['giving_strategies', 'giving_areas', 'giving_comments', 'giving_reviews', 'dd_requests']) {
      expect((await y1.sb.from(t).select('*')).data).toEqual([]);
    }
    await admin.from('families').update({ giving_advisor_id: null }).eq('id', ids.fx);
    expect(await b.givingStrategies(ids.fx)).toEqual([]);
  });

  it('partners get totals and stages only', async () => {
    const p = await as('cef');
    const [s] = await p.cohortSummaries();
    expect(s.registered).toBe(1);
    const fams = await p.partnerFamilies();
    expect(fams).toHaveLength(1);
    expect(Object.keys(fams[0]).sort()).toEqual(['familyName', 'since', 'stage']);
    const intro = await p.submitIntroduction({ familyName: `TEST Intro ${tag}`, contactName: 'C', contactEmail: mail('c'), note: '', cohortId: ids.cohort });
    expect(intro.status).toBe('received');
  });

  it('nobody can rewrite or forge the activity log', async () => {
    const a = await as('advA');
    const { error: e1 } = await a.sb.from('audit_events').update({ actor_name: 'x' }).eq('family_id', ids.fx);
    const { error: e2 } = await a.sb.from('audit_events').insert({ actor_id: ids.advA, actor_name: 'x', action: 'signed_in' });
    expect(e1).not.toBeNull();
    expect(e2).not.toBeNull();
  });

  it('two-step: staff must set it up; with only a password they see nothing', async () => {
    const fresh = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    expect((await fresh.signIn(mail('advB'), PW)).pending).toMatch(/^two-step/);
    expect((await fresh.sb.from('families').select('*')).data ?? []).toEqual([]);
    await expect(fresh.answers(ids.fx)).rejects.toThrow();
    await as('advA'); // sets it up if not yet done
    const again = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    expect((await again.signIn(mail('advA'), PW)).pending).toBe('two-step');
    await expect(again.verifyTwoStep('000000')).rejects.toThrow();
    expect((await again.sb.from('families').select('*')).data ?? []).toEqual([]);
    await again.verifyTwoStep(await totp(secrets.advA));
    expect((await again.sb.from('families').select('id')).data?.length).toBeGreaterThan(0);
  }, 60_000);

  it('two-step is optional for families, and enforced once they switch it on', async () => {
    const m = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    expect((await m.signIn(mail('m2'), PW)).pending).toBeUndefined();
    expect(await m.twoStepStatus()).toMatchObject({ enabled: false, required: false, app: false, passkeys: [] });
    const setup = await m.startTwoStepSetup();
    secrets.m2 = setup.secret;
    await m.verifyTwoStep(await totp(setup.secret), setup.factorId);
    const later = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    expect((await later.signIn(mail('m2'), PW)).pending).toBe('two-step');
    expect(await later.messages(ids.fx).catch(() => [])).toEqual([]);
  }, 60_000);

  it('password reset: unknown emails get the same answer; a link sets a new password once', async () => {
    const anon = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    await expect(anon.requestPasswordReset(`nobody.${tag}@example.com`)).resolves.toBeUndefined();
    const { data } = await admin.auth.admin.generateLink({ type: 'recovery', email: mail('r1') });
    const token = data.properties!.hashed_token;
    await expect(anon.completePasswordReset(token, 'short')).rejects.toThrow(/10/);
    await anon.completePasswordReset(token, 'a-brand-new-password');
    await expect(anon.completePasswordReset(token, 'another-new-password')).rejects.toThrow();
    const b = new SupabaseBackend(URL_!, ANON!, { persistSession: false });
    await expect(b.signIn(mail('r1'), PW)).rejects.toThrow();
    expect((await b.signIn(mail('r1'), 'a-brand-new-password')).user.name).toContain('Reset Member');
  }, 60_000);

  it('export and deletion: a member downloads only what they may see; requests reach only their advisor', async () => {
    const m1 = await as('m1');
    const out = (await m1.exportMyData()) as { my_answers: { answer: string }[] };
    expect(out.my_answers.map((x) => x.answer)).toContain('only mine');
    expect(JSON.stringify(out)).not.toContain('Other Family');
    await m1.requestDeletion('me', `test ${tag}`);
    expect(await (await as('advB')).deletionRequests()).toEqual([]);
    const a = await as('advA');
    const [r] = await a.deletionRequests();
    expect(r.requesterName).toContain('Member One');
    await expect(m1.closeDeletionRequest(r.id, 'done')).rejects.toThrow();
    await a.closeDeletionRequest(r.id, 'withdrawn');
    expect((await m1.deletionRequests())[0].status).toBe('withdrawn');
  }, 60_000);

  it('travel preferences: the sender and Operations only', async () => {
    const m1 = await as('m1');
    const a = await as('advA');
    expect((await m1.sb.from('travel_requests').select('*')).data ?? []).toEqual([]);
    await expect(a.travelRequests()).rejects.toThrow();
    await expect(m1.travelRequests()).rejects.toThrow();
    expect(await m1.myTravel()).toEqual([]);
    // Sending one notifies the real Operations lead, so on the live project the checks stop at the gate.
    if (URL_!.includes('cmyikhmuqnezwxblrxuo')) return;
    const trip = `Cornerstone ${tag}`;
    const id = await m1.submitTravel(null, trip, { from_city: 'Toronto', arrive: '2027-03-01', depart: '2027-03-04', cabin: 'business', transfer: 'car', room: 'king', allergy: 'none' });
    expect((await m1.myTravel()).map((r) => r.trip)).toEqual([trip]);
    expect(await (await as('m2')).myTravel()).toEqual([]);
    expect(await (await as('y1')).myTravel()).toEqual([]);
    await expect(a.setTravelStatus(id, 'booked', '')).rejects.toThrow();
    await expect(m1.submitTravel(null, trip, { from_city: 'Toronto', arrive: '2027-03-01', depart: '2027-03-04', cabin: 'business', transfer: 'car', room: 'king', passport: 'X1234567' } as never)).rejects.toThrow();
  }, 60_000);

  it('signed-out visitors and public sign-up get nothing', async () => {
    const anon = createClient(URL_!, ANON!, { auth: { persistSession: false } });
    expect((await anon.from('families').select('*')).data ?? []).toEqual([]);
    const { error } = await anon.auth.signUp({ email: mail('signup'), password: 'a-long-password-1' });
    expect(error).not.toBeNull();
  });
});
