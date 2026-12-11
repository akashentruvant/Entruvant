import { beforeEach, describe, expect, it } from 'vitest';
import { MockBackend, memoryKV } from './mock';
import { DEMO_PASSWORD } from './seed';

// These tests are the privacy promises the portal makes, written as checks.
// The same tests must pass against the real database before any family uses it.

let api: MockBackend;
const as = (email: string) => api.signIn(email, DEMO_PASSWORD);

beforeEach(() => {
  api = new MockBackend(memoryKV(), memoryKV());
});

describe('sign in', () => {
  it('rejects a wrong password', async () => {
    await expect(api.signIn('margaret@avery.family', 'nope')).rejects.toThrow();
  });
  it('rejects an invited user who has not accepted yet', async () => {
    await expect(as('grace@avery.family')).rejects.toThrow();
  });
  it('lets an invited user in after accepting, once', async () => {
    const s = await api.acceptInvitation('GRACE-2027', 'a-long-password');
    expect(s.user.name).toBe('Grace Avery');
    await expect(api.acceptInvitation('GRACE-2027', 'a-long-password')).rejects.toThrow();
  });
});

describe('Academy course player', () => {
  it('knowledge checks are marked on the server and complete the lesson at the pass mark', async () => {
    await as('david@avery.family');
    await expect(api.submitQuiz('l9', [0])).rejects.toThrow();
    const half = await api.submitQuiz('l9', [0, 0, 1]);
    expect(half).toMatchObject({ score: 33, passed: false, correct: [true, false, false] });
    expect((await api.progress('f-avery')).some((p) => p.lessonId === 'l9')).toBe(false);
    expect((await api.submitQuiz('l9', [0, 1, 0])).passed).toBe(true);
    expect((await api.progress('f-avery')).some((p) => p.lessonId === 'l9')).toBe(true);
  });
  it('finishing every lesson of a course earns its badge, which the family and advisor see; other families only if public', async () => {
    await as('david@avery.family');
    expect((await api.memberProfile('u-david')).badges).toEqual([]);
    for (const l of ['l1', 'l2']) await api.completeLesson(l);
    await api.completeLesson('l3', 'Sunday dinner');
    expect((await api.memberProfile('u-david')).badges).toEqual([]);
    await api.submitQuiz('l9', [0, 1, 0]);
    expect((await api.memberProfile('u-david')).badges.map((b) => b.title)).toEqual(['Beginning well']);
    expect((await api.memberProfile('u-margaret')).badges.length).toBe(1);
    await expect(api.saveMyProfile('x'.repeat(281), false)).rejects.toThrow();
    await api.saveMyProfile('Learning the family business.', false);
    await api.signOut();
    await as('bob@entruvant.com');
    expect((await api.familyBadges('f-avery')).length).toBe(2);
    expect((await api.memberProfile('u-david')).about).toBe('Learning the family business.');
    await expect(api.saveMyProfile('x', true)).rejects.toThrow();
    await api.signOut();
    await as('peter@okafor.family');
    await expect(api.memberProfile('u-david')).rejects.toThrow();
    expect(await api.familyBadges('f-avery')).toEqual([]);
    await api.signOut();
    await as('david@avery.family');
    await api.saveMyProfile('Learning the family business.', true);
    await api.signOut();
    await as('peter@okafor.family');
    const pub = await api.memberProfile('u-david');
    expect(pub.badges.length).toBe(1);
    expect(pub.relation).toBeUndefined();
  });
  it('notes, scores and feedback are personal; the discussion is the family’s', async () => {
    await as('margaret@avery.family');
    await api.saveLessonNote('l2', 'Only for me');
    await api.submitQuiz('l9', [0, 1, 0]);
    await api.addLessonComment('l2', 'Shall we read this together?');
    await api.touchLesson('l2', 42);
    expect((await api.lastLesson())).toMatchObject({ lessonId: 'l2', courseId: 'c-snap', seconds: 42 });
    expect((await api.myCourse('c-snap')).notes.l2).toBe('Only for me');
    await api.signOut();
    await as('david@avery.family');
    const d = await api.myCourse('c-snap');
    expect(d.notes).toEqual({});
    expect(d.quiz).toEqual({});
    expect(d.feedback).toEqual({});
    expect(d.comments.map((c) => c.body)).toContain('Shall we read this together?');
    await expect(api.deleteLessonComment(d.comments.find((c) => c.body.startsWith('Shall'))!.id)).rejects.toThrow();
    await api.signOut();
    await as('bob@entruvant.com');
    const t = await api.teamAcademy('f-avery');
    expect(t.quiz.length).toBe(1);
    expect(JSON.stringify(t)).not.toContain('Only for me');
    await expect(api.giveFeedback('u-margaret', 'l1', '')).rejects.toThrow();
    await api.giveFeedback('u-margaret', 'l9', 'Well done.');
    await api.signOut();
    await as('heath@entruvant.com');
    expect((await api.teamAcademy('f-avery')).quiz).toEqual([]);
    await expect(api.giveFeedback('u-margaret', 'l9', 'x')).rejects.toThrow();
    await expect(api.addLessonComment('l2', 'x', 'f-avery')).rejects.toThrow();
  });
  it('a locked course has no player', async () => {
    await as('margaret@avery.family');
    await expect(api.myCourse('c-blue')).rejects.toThrow();
    await expect(api.saveLessonNote('l7', 'x')).rejects.toThrow();
  });
});

describe('passkeys', () => {
  it('a passkey becomes the second step, and only its owner can use or remove it', async () => {
    await as('margaret@avery.family');
    const key = await api.addPasskey('Mac');
    expect(key.pending).toBeUndefined();
    const st = await api.twoStepStatus();
    expect(st).toMatchObject({ enabled: true, app: false });
    expect(st.passkeys.map((p) => p.name)).toEqual(['Mac']);
    await api.signOut();
    expect((await as('margaret@avery.family')).pending).toBe('two-step');
    await api.signOut();
    await as('david@avery.family');
    await expect(api.verifyWithPasskey(st.passkeys[0].id)).rejects.toThrow();
    await expect(api.removePasskey(st.passkeys[0].id)).rejects.toThrow();
    await api.signOut();
    await as('margaret@avery.family');
    await api.verifyWithPasskey(st.passkeys[0].id);
    await api.removePasskey(st.passkeys[0].id);
    expect((await api.twoStepStatus()).enabled).toBe(false);
  });
});

describe('"Each person sees only their own step"', () => {
  it('a member sees their own answers and only what others chose to share', async () => {
    await as('david@avery.family');
    const ids = (await api.answers('f-avery')).map((a) => a.id).sort();
    // a1 = Margaret, shared. a2 = Margaret, private. a3 = David's own.
    expect(ids).toEqual(['a1', 'a3']);
  });
  it('ratings are private to the person', async () => {
    await as('david@avery.family');
    expect(await api.ratings('f-avery')).toEqual([]);
  });
  it('the assigned advisor sees every answer', async () => {
    await as('bob@entruvant.com');
    expect((await api.answers('f-avery')).length).toBe(3);
  });
  it('a different advisor cannot see this family', async () => {
    await as('heath@entruvant.com');
    await expect(api.answers('f-avery')).rejects.toThrow();
    expect((await api.myFamilies()).map((f) => f.id)).toEqual(['f-okafor']);
  });
  it('one family cannot read another', async () => {
    await as('peter@okafor.family');
    await expect(api.answers('f-avery')).rejects.toThrow();
    await expect(api.messages('f-avery')).rejects.toThrow();
    await expect(api.documents('f-avery')).rejects.toThrow();
  });
  it('drafts stay with the advisor until published', async () => {
    await as('margaret@avery.family');
    expect((await api.documents('f-avery')).map((d) => d.id).sort()).toEqual(['d1', 'd3']);
    await as('david@avery.family');
    expect((await api.documents('f-avery')).map((d) => d.id)).toEqual(['d1']);
  });

  it('a document for one person reaches only them', async () => {
    await as('bob@entruvant.com');
    const d = await api.saveDocument({ familyId: 'f-avery', forUserId: 'u-margaret', kind: 'discovery', title: 'Margaret’s report', body: 'x' });
    await api.publishDocument(d.id);
    await as('margaret@avery.family');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(true);
    await as('david@avery.family');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(false);
  });

  it('folders: the advisor files; a member sees only folders holding something she may read', async () => {
    await as('bob@entruvant.com');
    const folders = await api.documentFolders('f-avery');
    expect(folders.map((f) => f.name)).toEqual(['Your journey', 'Giving', 'Agreements and legal', 'Family records']);
    const mine = await api.saveFolder({ familyId: 'f-avery', name: 'For Margaret' });
    await expect(api.saveFolder({ familyId: 'f-avery', name: 'for margaret' })).rejects.toThrow();
    const sub = await api.saveFolder({ familyId: 'f-avery', parentId: folders[1].id, name: 'Foundation' });
    await expect(api.saveFolder({ familyId: 'f-avery', parentId: sub.id, name: 'Too deep' })).rejects.toThrow();
    await api.fileDocument('d3', mine.id);
    await expect(api.deleteFolder(mine.id)).rejects.toThrow();
    await as('margaret@avery.family');
    expect((await api.documentFolders('f-avery')).map((f) => f.name)).toEqual(['Your journey', 'For Margaret']);
    await expect(api.fileDocument('d1', null)).rejects.toThrow();
    await expect(api.saveFolder({ familyId: 'f-avery', name: 'Mine' })).rejects.toThrow();
    await as('david@avery.family');
    expect((await api.documentFolders('f-avery')).map((f) => f.name)).toEqual(['Your journey']);
    await as('peter@okafor.family');
    await expect(api.documentFolders('f-avery')).rejects.toThrow();
  });

  it('a revised published document keeps the earlier version for those who may read it', async () => {
    await as('bob@entruvant.com');
    const [d1] = (await api.documents('f-avery')).filter((d) => d.id === 'd1');
    await api.saveDocument({ ...d1, body: 'Revised' });
    expect((await api.documents('f-avery')).find((d) => d.id === 'd1')?.version).toBe(2);
    const [d3] = (await api.documents('f-avery')).filter((d) => d.id === 'd3');
    await expect(api.saveDocument({ ...d3, forUserId: 'u-david' })).rejects.toThrow();
    await as('margaret@avery.family');
    const h = await api.documentHistory('d1');
    expect(h.map((v) => v.version)).toEqual([1]);
    expect(h[0].body).not.toBe('Revised');
    await as('david@avery.family');
    await expect(api.documentHistory('d3')).rejects.toThrow();
  });

  it('only the person it is for can share it with their family, and take it back', async () => {
    await as('bob@entruvant.com');
    const d = await api.saveDocument({ familyId: 'f-avery', forUserId: 'u-margaret', kind: 'discovery', title: 'Priority actions', body: 'x' });
    await api.publishDocument(d.id);
    await expect(api.shareMyDocument(d.id, true)).rejects.toThrow();
    await as('david@avery.family');
    await expect(api.shareMyDocument(d.id, true)).rejects.toThrow();
    await as('margaret@avery.family');
    await api.shareMyDocument(d.id, true);
    await as('david@avery.family');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(true);
    await as('peter@okafor.family');
    await expect(api.documents('f-avery')).rejects.toThrow();
    await as('margaret@avery.family');
    await api.shareMyDocument(d.id, false);
    await as('david@avery.family');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(false);
  });
});

describe('"Harbour Forum receives totals only, never content"', () => {
  beforeEach(() => as('harbour@partners.entruvant.com'));
  it('partners cannot read answers, ratings, documents or messages', async () => {
    await expect(api.answers('f-avery')).rejects.toThrow();
    await expect(api.ratings('f-avery')).rejects.toThrow();
    await expect(api.documents('f-avery')).rejects.toThrow();
    await expect(api.messages('f-avery')).rejects.toThrow();
  });
  it('partners get cohort totals', async () => {
    const [s] = await api.cohortSummaries();
    expect(s).toMatchObject({ registered: 2, snapshotsComplete: 1, inDiscovery: 1 });
  });
  it('the family view for partners carries only name and stage', async () => {
    const fams = await api.partnerFamilies();
    for (const f of fams) expect(Object.keys(f).sort()).toEqual(['familyName', 'since', 'stage']);
  });
});

describe('charities', () => {
  it('cannot read any family data', async () => {
    await as('eastside@charities.entruvant.com');
    await expect(api.answers('f-avery')).rejects.toThrow();
    await expect(api.myFamilies()).rejects.toThrow();
    await expect(api.cohortSummaries()).rejects.toThrow();
  });
});

describe('advisor actions', () => {
  it('only the assigned advisor can invite into a family', async () => {
    await as('heath@entruvant.com');
    await expect(api.inviteMember('f-avery', 'Samuel Avery', 'samuel@avery.family', 'Son')).rejects.toThrow();
    await as('bob@entruvant.com');
    const inv = await api.inviteMember('f-avery', 'Samuel Avery', 'samuel@avery.family', 'Son');
    expect(await api.lookupInvitation(inv.code)).toMatchObject({ name: 'Samuel Avery' });
  });
  it('family members cannot publish or create tasks', async () => {
    await as('margaret@avery.family');
    await expect(api.publishDocument('d2')).rejects.toThrow();
    await expect(api.addTask('f-avery', 'x')).rejects.toThrow();
  });
});

const file = (size = 10) => ({ name: 'a.pdf', type: 'application/pdf', size, data: 'data:application/pdf;base64,AA==' });

describe('"Confidential interactions between individual family members and their advisors"', () => {
  it('a member reads their own private thread but not another member’s', async () => {
    await as('david@avery.family');
    expect((await api.messages('f-avery', 'u-david')).length).toBe(1);
    await as('margaret@avery.family');
    await expect(api.messages('f-avery', 'u-david')).rejects.toThrow();
    await expect(api.sendMessage('f-avery', 'hi', 'u-david')).rejects.toThrow();
  });
  it('private messages never appear in the family thread', async () => {
    await as('margaret@avery.family');
    expect((await api.messages('f-avery')).some((m) => m.privateTo)).toBe(false);
  });
  it('the advisor reads every private thread in their family', async () => {
    await as('bob@entruvant.com');
    expect((await api.messages('f-avery', 'u-david')).length).toBe(1);
  });
});

describe('documents uploaded by family members', () => {
  it('private uploads are seen by the uploader and advisor only', async () => {
    await as('david@avery.family');
    const d = await api.uploadDocument('Shareholder agreement', file(), false);
    await as('margaret@avery.family');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(false);
    await expect(api.recordDocumentView(d.id)).rejects.toThrow();
    await as('bob@entruvant.com');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(true);
  });
  it('shared uploads are seen by the family', async () => {
    await as('david@avery.family');
    const d = await api.uploadDocument('Family tree', file(), true);
    await as('margaret@avery.family');
    expect((await api.documents('f-avery')).some((x) => x.id === d.id)).toBe(true);
  });
  it('rejects files over 2 MB', async () => {
    await as('david@avery.family');
    await expect(api.uploadDocument('Big', file(3 * 1024 * 1024), false)).rejects.toThrow();
  });
});

describe('audit log', () => {
  it('records the advisor reading answers, and the family can see it', async () => {
    await as('bob@entruvant.com');
    await api.answers('f-avery');
    await as('margaret@avery.family');
    expect((await api.accessLog()).some((e) => e.action === 'viewed_answers' && e.actorName === 'Bob Embury')).toBe(true);
  });
  it('the full activity log is advisor-only', async () => {
    await as('margaret@avery.family');
    await expect(api.activity('f-avery')).rejects.toThrow();
    await as('harbour@partners.entruvant.com');
    await expect(api.activity('f-avery')).rejects.toThrow();
  });
});

describe('Academy', () => {
  it('courses unlock by stage', async () => {
    await as('peter@okafor.family'); // Okafor family is at Snapshot
    expect((await api.courses()).map((c) => c.id)).toEqual(['c-snap']);
    await expect(api.lessons('c-disc')).rejects.toThrow();
    await as('margaret@avery.family'); // Avery family is at Discovery
    expect((await api.courses()).map((c) => c.id)).toEqual(['c-snap', 'c-disc']);
  });
  it('progress is private to the person and their advisor', async () => {
    await as('david@avery.family');
    expect(await api.progress('f-avery')).toEqual([]);
    await as('bob@entruvant.com');
    expect((await api.progress('f-avery')).length).toBe(3);
  });
  it('assignments need a response', async () => {
    await as('david@avery.family');
    await expect(api.completeLesson('l3', '')).rejects.toThrow();
    await api.completeLesson('l3', 'Something real.');
  });
  it('partners cannot see courses', async () => {
    await as('harbour@partners.entruvant.com');
    await expect(api.courses()).rejects.toThrow();
  });
});

describe('tasks and stages', () => {
  it('changing stage creates that stage’s default tasks once', async () => {
    await as('bob@entruvant.com');
    await api.setStage('f-avery', 'cornerstone');
    await api.setStage('f-avery', 'discovery');
    await api.setStage('f-avery', 'cornerstone');
    const travel = (await api.tasks('f-avery')).filter((t) => t.templateKey === 'corn-travel');
    expect(travel.map((t) => t.assigneeId).sort()).toEqual(['u-david', 'u-margaret']);
  });
  it('members add tasks for themselves only', async () => {
    await as('margaret@avery.family');
    const t = await api.addOwnTask('Call the lawyer');
    expect(t.assigneeId).toBe('u-margaret');
    await as('david@avery.family');
    await expect(api.setTaskDone(t.id, true)).rejects.toThrow();
  });
  it('stage changes and invitations are queued for HubSpot', async () => {
    await as('bob@entruvant.com');
    await api.setStage('f-avery', 'cornerstone');
    await api.inviteMember('f-avery', 'Samuel Avery', 'samuel@avery.family', 'Son');
    expect((await api.outbox()).map((e) => e.kind).sort()).toEqual(['family.stage_changed', 'member.invited']);
  });
});

describe('team tasks', () => {
  it('the family never sees a team-only task about them, or its comments', async () => {
    await as('margaret@avery.family');
    const titles = (await api.tasks('f-avery')).map((t) => t.title);
    expect(titles).not.toContain('Ask Harbour Forum whether the Averys can join the spring cohort');
    await expect(api.taskComments('t-team1')).rejects.toThrow();
  });
  it('the assignee sees a task about a family they do not advise, and that family’s name only', async () => {
    await as('heath@entruvant.com');
    const mine = (await api.allTasks()).filter((t) => t.assigneeId === 'u-heath');
    expect(mine.map((t) => t.id)).toContain('t-team1');
    expect((await api.family('f-avery')).name).toBe('The Avery family');
    await expect(api.tasks('f-avery')).rejects.toThrow();
    await expect(api.answers('f-avery')).rejects.toThrow();
    await api.updateTask('t-team1', { status: 'done' });
  });
  it('every staff member sees team tasks with no family; families and partners never do', async () => {
    await as('heath@entruvant.com');
    expect((await api.allTasks()).some((t) => t.id === 't-team2')).toBe(true);
    await as('peter@okafor.family');
    await expect(api.taskComments('t-team2')).rejects.toThrow();
  });
  it('one form: a colleague, a family member, or the whole family; team-only or visible', async () => {
    await as('bob@entruvant.com');
    const a = await api.createTask({ title: 'Prepare the Harbour Forum deck', assigneeId: 'u-heath', visibility: 'family' });
    expect(a.visibility).toBe('team'); // no family means team only, whatever was asked
    const b = await api.createTask({ title: 'Send Margaret the reading list', familyId: 'f-avery', assigneeId: 'u-bob', visibility: 'family' });
    const c = await api.createTask({ title: 'Read chapter 2', familyId: 'f-avery', assigneeId: 'u-david', visibility: 'family' });
    await expect(api.createTask({ title: 'x', familyId: 'f-avery', assigneeId: 'u-david', visibility: 'team' })).rejects.toThrow();
    await expect(api.createTask({ title: 'x', familyId: 'f-avery', assigneeId: 'u-peter', visibility: 'family' })).rejects.toThrow();
    await expect(api.createTask({ title: 'x', familyId: 'f-okafor', visibility: 'family' })).rejects.toThrow();
    await as('david@avery.family');
    const seen = (await api.tasks('f-avery')).map((t) => t.id);
    expect(seen).toEqual(expect.arrayContaining([b.id, c.id]));
    expect(seen).not.toContain(a.id);
    await as('heath@entruvant.com');
    expect((await api.allTasks()).map((t) => t.id)).toContain(a.id);
  });
});

describe('tasks follow the family’s stage', () => {
  it('the family sees a later stage’s task only once they reach it', async () => {
    await as('bob@entruvant.com');
    const later = await api.createTask({ title: 'Pack for the Cornerstone weekend', familyId: 'f-avery', visibility: 'family', stage: 'cornerstone' });
    const now = await api.createTask({ title: 'Read your Snapshot again', familyId: 'f-avery', visibility: 'family', stage: 'snapshot' });
    await as('margaret@avery.family');
    let seen = (await api.tasks('f-avery')).map((t) => t.id);
    expect(seen).toContain(now.id);
    expect(seen).not.toContain(later.id);
    await expect(api.taskComments(later.id)).rejects.toThrow();
    await as('bob@entruvant.com');
    await api.setStage('f-avery', 'cornerstone');
    await as('margaret@avery.family');
    seen = (await api.tasks('f-avery')).map((t) => t.id);
    expect(seen).toContain(later.id);
  });
});

describe('family usage', () => {
  it('records a family member’s sections, for them and their advisor only', async () => {
    await as('margaret@avery.family');
    const before = (await api.usage()).length;
    await api.logUsage('tasks');
    await api.logUsage('tasks');
    const mine = await api.usage();
    expect(mine.length).toBe(before + 1);
    expect(mine.every((e) => e.userId === 'u-margaret')).toBe(true);
    await as('david@avery.family');
    expect((await api.usage()).some((e) => e.userId === 'u-margaret')).toBe(false);
    await as('bob@entruvant.com');
    await api.logUsage('home');
    const fam = await api.usage('f-avery');
    expect(fam.some((e) => e.userId === 'u-margaret' && e.area === 'tasks')).toBe(true);
    expect(fam.some((e) => e.userId === 'u-bob')).toBe(false);
    await as('heath@entruvant.com');
    expect(await api.usage('f-avery')).toEqual([]);
    await as('harbour@partners.entruvant.com');
    await expect(api.usage('f-avery')).rejects.toThrow();
  });
});

describe('notifications', () => {
  it('tells the right people, never the writer, and never carries a message’s words', async () => {
    await as('david@avery.family');
    await api.markNotificationsRead();
    await as('margaret@avery.family');
    await api.markNotificationsRead();
    await api.sendMessage('f-avery', 'Very private words');
    expect((await api.notifications()).filter((n) => !n.read)).toEqual([]);
    await as('david@avery.family');
    const fresh = (await api.notifications()).filter((n) => !n.read);
    expect(fresh.length).toBe(1);
    expect(fresh[0].title).not.toContain('Very private');
    expect(fresh[0].link).toBe('/family/messages');
    await as('bob@entruvant.com');
    expect((await api.notifications()).some((n) => !n.read && n.kind === 'message' && n.link.includes('tab=messages'))).toBe(true);
    await as('heath@entruvant.com');
    expect((await api.notifications()).some((n) => n.familyId === 'f-avery')).toBe(false);
    await as('david@avery.family');
    await api.markNotificationsRead([fresh[0].id]);
    expect((await api.notifications()).filter((n) => !n.read)).toEqual([]);
    await api.setEmailAlerts(false);
    expect(await api.emailAlerts()).toBe(false);
  });
});

describe('roadmap votes', () => {
  it('a family member votes, changes the reason and takes it back', async () => {
    await as('margaret@avery.family');
    await api.roadmapVote('B19', true, 'We would use this');
    await api.roadmapVote('B19', true, 'Better wording');
    const mine = (await api.myRoadmapVotes()).filter((v) => v.itemId === 'B19');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ mine: true, note: 'Better wording' });
    await api.roadmapVote('B19', false);
    expect((await api.myRoadmapVotes()).filter((v) => v.itemId === 'B19')).toEqual([]);
  });
  it('families see their own family\'s votes and never another family\'s', async () => {
    await as('margaret@avery.family');
    await api.roadmapVote('B20', true);
    const others = (await api.roadmapVoteList().catch(() => null));
    expect(others).toBeNull();
    expect((await api.myRoadmapVotes()).every((v) => v.name.endsWith('Avery'))).toBe(true);
  });
  it('the team sees every vote and cannot vote', async () => {
    await as('margaret@avery.family');
    await api.roadmapVote('B20', true, 'For the grandchildren');
    await as('bob@entruvant.com');
    const all = await api.roadmapVoteList();
    expect(all.some((v) => v.itemId === 'B20' && v.note === 'For the grandchildren' && v.familyName.includes('Avery'))).toBe(true);
    await expect(api.roadmapVote('B20', true)).rejects.toThrow();
  });
});

describe('feature requests', () => {
  it('anyone can suggest, and sees only their own', async () => {
    await as('margaret@avery.family');
    await api.submitFeatureRequest('A family calendar', 'For Academy sessions');
    expect((await api.myFeatureRequests()).map((r) => r.title)).toContain('A family calendar');
    await as('david@avery.family');
    expect((await api.myFeatureRequests()).some((r) => r.title === 'A family calendar')).toBe(false);
    await as('harbour@partners.entruvant.com');
    await api.submitFeatureRequest('Board summary');
    await expect(api.featureRequestList()).rejects.toThrow();
  });
  it('the team sees all, answers, and the sender reads the reply', async () => {
    await as('margaret@avery.family');
    await api.submitFeatureRequest('A family calendar');
    await as('bob@entruvant.com');
    const r = (await api.featureRequestList()).find((x) => x.title === 'A family calendar')!;
    expect(r.orgName).toContain('Avery');
    await api.answerFeatureRequest(r.id, 'planned', 'Coming in B7', 'B7');
    await as('margaret@avery.family');
    expect((await api.myFeatureRequests()).find((x) => x.id === r.id)).toMatchObject({ status: 'planned', reply: 'Coming in B7', roadmapItem: 'B7' });
  });
});

describe('Community', () => {
  it('a family post to everyone waits for the team; anonymity holds for other families; a report hides it again', async () => {
    await as('margaret@avery.family');
    await api.communityPost({ title: 'Sunday dinners', body: 'How do you keep them going?', topic: 'family', audience: 'community', anonymous: true });
    expect((await api.communityFeed()).find((p) => p.title === 'Sunday dinners')?.status).toBe('held');
    await api.signOut();
    await as('peter@okafor.family');
    expect((await api.communityFeed()).some((p) => p.title === 'Sunday dinners')).toBe(false);
    await api.signOut();
    await as('bob@entruvant.com');
    const q = (await api.communityQueue()).find((x) => x.title === 'Sunday dinners')!;
    expect(q.author).toContain('Margaret');
    await api.communityModerate('post', q.id, 'approved');
    await api.signOut();
    await as('peter@okafor.family');
    const seen = (await api.communityFeed()).find((p) => p.title === 'Sunday dinners')!;
    expect(seen.author).toBe('A member of the community');
    expect(JSON.stringify(seen)).not.toContain('Margaret');
    await api.communityReport('post', seen.id, 'Off topic');
    await api.signOut();
    await as('david@avery.family');
    expect((await api.communityFeed()).some((p) => p.title === 'Sunday dinners')).toBe(false);
  });
  it('a family-only post never reaches another family, and a closed community refuses families', async () => {
    await as('margaret@avery.family');
    await api.communityPost({ title: 'Just us', body: 'For the Averys', topic: 'family', audience: 'family', anonymous: false });
    await api.signOut();
    await as('david@avery.family');
    expect((await api.communityFeed()).some((p) => p.title === 'Just us')).toBe(true);
    await api.signOut();
    await as('peter@okafor.family');
    expect((await api.communityFeed()).some((p) => p.title === 'Just us')).toBe(false);
    await api.signOut();
    await as('akash@entruvant.com');
    await api.setCommunityOpen(false);
    await api.signOut();
    await as('margaret@avery.family');
    expect(await api.communityOpen()).toBe(false);
    await expect(api.communityPost({ title: 'x', body: 'y', topic: 'general', audience: 'community', anonymous: false })).rejects.toThrow();
  });
});

describe('travel preferences', () => {
  const trip: import('./types').TravelDetails = { from_city: 'Toronto', arrive: '2027-03-04', depart: '2027-03-07', cabin: 'business', seat: 'aisle', transfer: 'car', room: 'king', dietary: ['halal'], allergy: 'none', access: 'none' };
  it('go to Operations only: not the advisor, not the rest of the family', async () => {
    await as('margaret@avery.family');
    const r = await api.submitTravel(null, 'Cornerstone', { ...trip });
    expect((await api.myTravel()).map((x) => x.id)).toEqual([r]);
    await as('david@avery.family');
    expect(await api.myTravel()).toEqual([]);
    await as('bob@entruvant.com');
    await expect(api.travelRequests()).rejects.toThrow();
    await expect(api.setTravelStatus(r, 'booked', '')).rejects.toThrow();
    await as('akash@entruvant.com');
    const all = await api.travelRequests();
    expect(all.map((x) => [x.userName, x.status])).toEqual([['Margaret Avery', 'submitted']]);
  });
  it('rejects values outside the lists, and staff cannot send them', async () => {
    await as('margaret@avery.family');
    await expect(api.submitTravel(null, 'Cornerstone', { ...trip, cabin: 'jet' as never })).rejects.toThrow();
    await expect(api.submitTravel(null, 'Cornerstone', { ...trip, passport: 'X1' } as never)).rejects.toThrow();
    await expect(api.submitTravel(null, 'Cornerstone', { ...trip, depart: '2027-03-01' })).rejects.toThrow();
    await as('akash@entruvant.com');
    await expect(api.submitTravel(null, 'Cornerstone', { ...trip })).rejects.toThrow();
  });
  it('can be changed until booked, and the member sees the status and note', async () => {
    await as('margaret@avery.family');
    const r = await api.submitTravel(null, 'Cornerstone', { ...trip });
    await api.submitTravel(r, 'Cornerstone', { ...trip, seat: 'window' });
    await as('akash@entruvant.com');
    await api.setTravelStatus(r, 'booked', 'Itinerary sent by email.');
    await as('margaret@avery.family');
    const [mine] = await api.myTravel();
    expect([mine.status, mine.opsNote, mine.details.seat]).toEqual(['booked', 'Itinerary sent by email.', 'window']);
    await expect(api.submitTravel(r, 'Cornerstone', { ...trip })).rejects.toThrow();
  });
});

describe('trusted partners (specialists)', () => {
  it('a member asks for an introduction; Ops and her advisor see it, her family does not', async () => {
    await as('margaret@avery.family');
    const firms = await api.specialists();
    expect(firms.length).toBeGreaterThan(0);
    const plain = firms.find((f) => !f.commercial)!;
    await api.requestSpecialist(plain.id, 'A review of our home network', false, '');
    await expect(api.requestSpecialist(plain.id, 'Again', false, '')).rejects.toThrow();
    expect((await api.specialistRequests()).length).toBe(1);
    await as('david@avery.family');
    expect(await api.specialistRequests()).toEqual([]);
    await as('bob@entruvant.com');
    expect((await api.specialistRequests()).map((r) => r.userName)).toEqual(['Margaret Avery']);
    await expect(api.setSpecialistRequest((await api.specialistRequests())[0].id, 'introduced', '')).rejects.toThrow();
    await as('akash@entruvant.com');
    const [r] = await api.specialistRequests();
    expect(r.shareJourney).toBe(false);
    await api.setSpecialistRequest(r.id, 'introduced', 'Email sent');
    await as('margaret@avery.family');
    expect((await api.specialistRequests())[0]).toMatchObject({ status: 'introduced', opsNote: 'Email sent' });
  });
  it('the Monday dashboard: team only, hours for Ops, families named only to those who can open them', async () => {
    await as('margaret@avery.family');
    await expect(api.teamDashboard()).rejects.toThrow();
    await as('akash@entruvant.com');
    const ops = await api.teamDashboard();
    expect(ops.hours).not.toBeNull();
    expect(ops.stages.map((s) => s.stage)[0]).toBe('snapshot');
    await as('heath@entruvant.com');
    const h = await api.teamDashboard();
    expect(h.hours).toBeNull();
    expect(h.families).toBe(ops.families);
    for (const f of h.needsAttention) if (f.name) expect((await api.myFamilies()).some((x: { id: string }) => x.id === f.familyId)).toBe(true);
  });

  it('shows a firm only when the relationship is stated and the check is recent', async () => {
    await as('akash@entruvant.com');
    const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const base = { area: 'tax' as const, summary: '', askedFor: [], location: '', website: '', active: true };
    await api.saveSpecialist({ ...base, name: 'Unstated', commercial: null, checkedOn: day(10) });
    await api.saveSpecialist({ ...base, name: 'Stale', commercial: '', checkedOn: day(600) });
    await api.saveSpecialist({ ...base, name: 'Fresh', commercial: '', checkedOn: day(10) });
    await expect(api.saveSpecialist({ ...base, name: 'Future', commercial: '', checkedOn: day(-2) })).rejects.toThrow();
    await as('margaret@avery.family');
    const names = (await api.specialists()).map((f) => f.name);
    expect(names).toContain('Fresh');
    expect(names).not.toContain('Unstated');
    expect(names).not.toContain('Stale');
  });

  it('a firm with a commercial relationship needs the disclosure read, word for word', async () => {
    await as('margaret@avery.family');
    const paid = (await api.specialists()).find((f) => f.commercial)!;
    await expect(api.requestSpecialist(paid.id, 'Wills', true, '')).rejects.toThrow();
    await api.requestSpecialist(paid.id, 'Wills', true, paid.commercial!);
    expect((await api.specialistRequests())[0].commercialSeen).toBe(paid.commercial);
  });
  it('only Operations edits the list; hidden firms are not shown to families', async () => {
    await as('bob@entruvant.com');
    await expect(api.saveSpecialist({ name: 'X', area: 'tax', summary: '', askedFor: [], location: '', website: '', commercial: '', active: true })).rejects.toThrow();
    await as('akash@entruvant.com');
    await api.saveSpecialist({ name: 'Quiet Firm', area: 'tax', summary: '', askedFor: [], location: '', website: '', commercial: '', active: false });
    expect((await api.specialists()).some((f) => f.name === 'Quiet Firm')).toBe(true);
    await as('margaret@avery.family');
    expect((await api.specialists()).some((f) => f.name === 'Quiet Firm')).toBe(false);
    await as('harbour@partners.entruvant.com');
    expect(await api.specialists()).toEqual([]);
  });
});

describe('insights', () => {
  it('each person keeps their own read and saved marks; staff see counts only', async () => {
    await as('margaret@avery.family');
    await api.markInsight('preparing-heirs', true);
    await api.markInsight('values-not-money', undefined, true);
    await api.markInsight('values-not-money', undefined, false);
    expect((await api.insightMarks()).filter((m) => m.savedAt)).toEqual([]);
    await expect(api.insightCounts()).rejects.toThrow();
    await expect(api.setFeaturedInsight('preparing-heirs')).rejects.toThrow();
    await as('david@avery.family');
    expect(await api.insightMarks()).toEqual([]);
    await api.markInsight('preparing-heirs', true, true);
    await as('bob@entruvant.com');
    await api.markInsight('preparing-heirs', true);
    expect((await api.insightCounts()).find((c) => c.slug === 'preparing-heirs')).toEqual({ slug: 'preparing-heirs', readers: 2, saves: 1 });
    await as('akash@entruvant.com');
    await api.setFeaturedInsight('giving-as-a-family');
    await as('margaret@avery.family');
    expect(await api.featuredInsight()).toBe('giving-as-a-family');
  });
  it('every imported article has a known stage and a body', async () => {
    const { INSIGHTS } = await import('../insights');
    const { insightStage } = await import('../insightTypes');
    expect(INSIGHTS.length).toBeGreaterThanOrEqual(8);
    for (const a of INSIGHTS) {
      expect(insightStage(a), a.slug).toBeTruthy();
      expect(a.blocks.length, a.slug).toBeGreaterThan(5);
      expect(a.blocks.some((b) => 'text' in b && /Begin with a Legacy Snapshot: fifteen/.test(b.text)), a.slug).toBe(false);
    }
  });
});

describe('partner portal', () => {
  it('a partner reads its own workspace and published documents; staff read any; Sales and Ops edit', async () => {
    await as('harbour@partners.entruvant.com');
    const w = await api.partnerWorkspace();
    expect(w.partnerName).toBe('Harbour Forum');
    expect(w.agreement.length).toBeGreaterThan(0);
    await expect(api.partnerWorkspace('p-other')).rejects.toThrow();
    await expect(api.savePartnerWorkspace('p-harbour', 'x', [], null)).rejects.toThrow();
    await expect(api.savePartnerDoc(null, 'p-harbour', 'Mine', 'other', '', true)).rejects.toThrow();
    const n = (await api.partnerDocs()).length;
    await as('heath@entruvant.com');
    await api.savePartnerDoc(null, 'p-harbour', 'Draft report', 'report', 'Not yet', false);
    expect((await api.partnerDocs('p-harbour')).length).toBe(n + 1);
    await as('harbour@partners.entruvant.com');
    expect((await api.partnerDocs()).length).toBe(n);
    await as('bob@entruvant.com');
    await expect(api.savePartnerWorkspace('p-harbour', 'x', [], null)).rejects.toThrow();
    expect((await api.partnerWorkspace('p-harbour')).partnerName).toBe('Harbour Forum');
    await as('margaret@avery.family');
    await expect(api.partnerWorkspace('p-harbour')).rejects.toThrow();
    await expect(api.partnerImpact('p-harbour')).rejects.toThrow();
  });
  it('the joint plan: the partner adds and ticks; changes only its own; Sales is told', async () => {
    await as('harbour@partners.entruvant.com');
    const mine = await api.savePartnerPlanItem(null, null, 'Book the venue', 'partner', null);
    const theirs = (await api.partnerPlan()).find((i) => !i.mine)!;
    await api.setPartnerPlanDone(theirs.id, true);
    await expect(api.deletePartnerPlanItem(theirs.id)).rejects.toThrow();
    await api.deletePartnerPlanItem(mine);
    await api.savePartnerPlanItem(null, null, 'Send the member list', 'partner', null);
    await as('heath@entruvant.com');
    expect((await api.notifications()).some((x) => x.title === 'Harbour Forum added to the joint plan')).toBe(true);
  });
  it('impact: totals hidden from the partner until three families, never from staff', async () => {
    await as('harbour@partners.entruvant.com');
    const i = await api.partnerImpact();
    expect(i.families).toBe(2);
    expect([i.members, i.lessons, i.badges]).toEqual([null, null, null]);
    await as('heath@entruvant.com');
    expect((await api.partnerImpact('p-harbour')).members).not.toBeNull();
  });
});

describe('charity portal', () => {
  it('a charity sees a family name only once the family names itself, and never the family id', async () => {
    await as('eastside@charities.entruvant.com');
    let gifts = await api.giftList();
    const avery = gifts.find((g) => g.id === 'g1')!;
    expect(avery.familyName).toBeUndefined();
    expect(gifts.every((g) => g.familyId === undefined)).toBe(true);
    await expect(api.setGiftNamed('g1', true)).rejects.toThrow();
    await as('margaret@avery.family');
    await api.setGiftNamed('g1', true);
    await as('peter@okafor.family');
    await expect(api.setGiftNamed('g1', false)).rejects.toThrow();
    expect((await api.giftList()).some((g) => g.id === 'g1')).toBe(false);
    await as('eastside@charities.entruvant.com');
    gifts = await api.giftList();
    expect(gifts.find((g) => g.id === 'g1')!.familyName).toBe('The Avery family');
  });
  it('a charity may only mark received or thanked; thanks reach the family without detail', async () => {
    await as('eastside@charities.entruvant.com');
    await expect(api.setGiftStatus('g1', 'sent')).rejects.toThrow();
    await api.setGiftStatus('g1', 'received');
    await api.setGiftStatus('g1', 'thanked');
    await as('margaret@avery.family');
    await expect(api.setGiftStatus('g1', 'received')).rejects.toThrow();
    expect((await api.notifications()).some((x) => x.title === 'A charity you give to has said thank you')).toBe(true);
    await expect(api.recordGift(null, 'c-eastside', 'f-avery', 'gift', '', null)).rejects.toThrow();
  });
  it('volunteering: only giving families, capacity holds, the charity sees names', async () => {
    await as('eastside@charities.entruvant.com');
    const sid = await api.saveVolunteerSlot(null, { title: 'One place', startsAt: new Date(Date.now() + 86400000).toISOString(), endsAt: new Date(Date.now() + 90000000).toISOString(), place: '', spots: 1, details: '' });
    await as('david@avery.family');
    await api.volunteer(sid, true);
    await as('margaret@avery.family');
    await expect(api.volunteer(sid, true)).rejects.toThrow();
    await as('eastside@charities.entruvant.com');
    expect((await api.volunteerRota()).find((s) => s.id === sid)!.volunteers).toEqual(['David Avery']);
    await as('peter@okafor.family');
    expect((await api.volunteerRota()).find((s) => s.id === sid)!.volunteers).toBeUndefined();
  });
  it('due diligence: the charity sends, the Giving team reviews, families and other staff cannot see it', async () => {
    await as('eastside@charities.entruvant.com');
    const iid = await api.saveDdItem(null, 'accounts', 'Accounts 2025', null, 'https://example.org/accounts', '');
    await as('margaret@avery.family');
    await expect(api.ddItems('c-eastside')).rejects.toThrow();
    await as('bob@entruvant.com');
    await expect(api.reviewDdItem(iid, 'reviewed', '')).rejects.toThrow();
    await as('lawrence@entruvant.com');
    expect((await api.notifications()).length).toBeGreaterThanOrEqual(0);
    await api.reviewDdItem(iid, 'questions', 'Please send the signed copy.');
    await as('eastside@charities.entruvant.com');
    expect((await api.ddItems()).find((d) => d.id === iid)!.status).toBe('questions');
  });
});

describe('charity portal, phase 1', () => {
  it('profile: the charity and the Giving team edit; donor families see it without the contact; others see nothing', async () => {
    await as('eastside@charities.entruvant.com');
    await api.saveCharityProfile(null, { mission: 'Beds and meals', registration: '1234567', website: 'https://eastside.example.org', causes: 'Homelessness', regions: 'East London', contactName: 'Ruth', contactEmail: 'Ruth@Example.org' });
    expect((await api.charityProfile()).contactEmail).toBe('ruth@example.org');
    await expect(api.saveCharityProfile(null, { mission: '', registration: '', website: 'http://x.org', causes: '', regions: '', contactName: '', contactEmail: '' })).rejects.toThrow();
    await as('margaret@avery.family');
    const p = await api.charityProfile('c-eastside');
    expect([p.mission, p.contactName, p.contactEmail]).toEqual(['Beds and meals', '', '']);
    await expect(api.saveCharityProfile('c-eastside', { ...p })).rejects.toThrow();
    await as('harbour@partners.entruvant.com');
    await expect(api.charityProfile('c-eastside')).rejects.toThrow();
  });
  it('approval and messages: the Giving team approves and replies; the charity is told; delivery staff and families cannot', async () => {
    await as('eastside@charities.entruvant.com');
    await expect(api.approveCharity('c-eastside', true)).rejects.toThrow();
    await api.postCharityMessage(null, 'When will you review our accounts?');
    await as('bob@entruvant.com');
    await expect(api.charityMessages('c-eastside')).rejects.toThrow();
    await expect(api.approveCharity('c-eastside', true)).rejects.toThrow();
    await as('lawrence@entruvant.com');
    expect((await api.notifications()).some((n) => n.title === 'New message from Eastside Night Shelter')).toBe(true);
    expect((await api.staffCharities()).find((c) => c.id === 'c-eastside')!.awaitingReply).toBe(true);
    await api.postCharityMessage('c-eastside', 'This week.');
    await api.approveCharity('c-eastside', true);
    await as('eastside@charities.entruvant.com');
    expect((await api.charityMessages()).map((m) => m.fromCharity)).toEqual([true, false]);
    const titles = (await api.notifications()).map((n) => n.title);
    expect(titles).toEqual(expect.arrayContaining(['New message from Entruvant', 'Entruvant has approved your due diligence']));
    expect((await api.charityProfile()).approved).toBe(true);
    await as('margaret@avery.family');
    await expect(api.charityMessages('c-eastside')).rejects.toThrow();
  });
  it('documents carry a validity date; a new gift tells the charity without naming the family', async () => {
    await as('eastside@charities.entruvant.com');
    const d = await api.saveDdItem(null, 'accounts', 'Accounts 2025', null, 'https://example.org/a', '', '2027-09-30');
    expect((await api.ddItems()).find((x) => x.id === d)!.expiresOn).toBe('2027-09-30');
    await as('lawrence@entruvant.com');
    await api.recordGift(null, 'c-eastside', 'f-okafor', 'gift', 'Coats', null);
    await as('eastside@charities.entruvant.com');
    const n = (await api.notifications()).find((x) => x.title === 'A family has made a gift or pledge through Entruvant')!;
    expect(n.familyId).toBeUndefined();
  });
});

describe('charity portal, phase 2', () => {
  const soon = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  it('reports: the Giving team asks, the charity answers in outcomes not money, donor families read it', async () => {
    await as('eastside@charities.entruvant.com');
    await expect(api.requestCharityReport('c-eastside', 'Winter', soon(10), '')).rejects.toThrow();
    await as('lawrence@entruvant.com');
    const rid = await api.requestCharityReport('c-eastside', 'Winter report', soon(10), 'Beds and meals');
    await as('eastside@charities.entruvant.com');
    expect((await api.reportRequests()).some((r) => r.id === rid && !r.reportId)).toBe(true);
    await expect(api.postCharityReport(rid, 'Winter', '', 'Done', [{ label: 'Raised', value: '£40,000' }], '')).rejects.toThrow();
    await api.postCharityReport(rid, 'Winter report', 'Winter 2026', 'Forty beds opened.', [{ label: 'Beds', value: '40' }], '');
    await expect(api.postCharityReport(rid, 'Again', '', 'x', [], '')).rejects.toThrow();
    await as('margaret@avery.family');
    expect((await api.charityReports()).some((r) => r.title === 'Winter report')).toBe(true);
    expect((await api.notifications()).some((n) => n.title === 'An impact report from a charity you give to')).toBe(true);
    await expect(api.reportRequests()).rejects.toThrow();
    await as('harbour@partners.entruvant.com');
    expect(await api.charityReports()).toEqual([]);
  });
  it('in person: the family asks and agrees to be known; the charity sees it only once the Giving team sends it', async () => {
    await as('margaret@avery.family');
    await expect(api.requestVisit({ charityId: 'c-eastside', kind: 'visit', dates: [soon(10)], attendeeIds: ['u-margaret'], needs: '', consent: false, photosOk: false })).rejects.toThrow();
    await expect(api.requestVisit({ charityId: 'c-eastside', kind: 'visit', dates: [soon(10)], attendeeIds: ['u-peter'], needs: '', consent: true, photosOk: false })).rejects.toThrow();
    const vid = await api.requestVisit({ charityId: 'c-eastside', kind: 'handover', dates: [soon(10)], attendeeIds: ['u-margaret', 'u-david'], needs: 'Step-free', consent: true, photosOk: false });
    await as('eastside@charities.entruvant.com');
    expect(await api.visits()).toEqual([]);
    await expect(api.respondVisit(vid, true, new Date(Date.now() + 864e6).toISOString(), 'Hall', '', '')).rejects.toThrow();
    await as('peter@okafor.family');
    expect(await api.visits()).toEqual([]);
    await as('bob@entruvant.com');
    expect((await api.visits()).length).toBe(1);
    await expect(api.sendVisitToCharity(vid, '')).rejects.toThrow();
    await as('lawrence@entruvant.com');
    await api.sendVisitToCharity(vid, 'A quiet handover');
    await as('eastside@charities.entruvant.com');
    const v = (await api.visits())[0];
    expect([v.familyName, v.familyId, v.photosOk, v.attendees]).toEqual(['The Avery family', undefined, false, ['David Avery', 'Margaret Avery']]);
    await api.respondVisit(vid, true, new Date(Date.now() + 864e6).toISOString(), 'Main hall', 'Ask for Ruth', '');
    await as('david@avery.family');
    expect((await api.notifications()).some((n) => n.title === 'Your visit to a charity is confirmed')).toBe(true);
    expect((await api.visits())[0].status).toBe('confirmed');
    await api.cancelVisit(vid);
    await as('eastside@charities.entruvant.com');
    expect((await api.notifications()).some((n) => n.title === 'An in-person visit has been cancelled')).toBe(true);
  });
});

describe('Academy monthly connections', () => {
  it('the participant sees their own, never the private notes; others in the family see none', async () => {
    await as('margaret@avery.family');
    const mine = await api.myConnections();
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.some((c) => 'privateNotes' in c)).toBe(false);
    expect(JSON.stringify(mine)).not.toContain('Hesitant');
    await as('david@avery.family');
    expect(await api.myConnections()).toEqual([]);
    await expect(api.saveConnectionPrep(mine.find((c) => c.status === 'scheduled')!.id, 'a', 'b', 'c')).rejects.toThrow();
  });
  it('the family advisor sees everything; another advisor sees nothing and cannot schedule', async () => {
    await as('bob@entruvant.com');
    const all = await api.staffConnections('f-avery');
    expect(all.some((c) => c.privateNotes.includes('Hesitant'))).toBe(true);
    await as('heath@entruvant.com');
    expect(await api.staffConnections()).toEqual([]);
    await expect(api.scheduleConnections({ memberId: 'u-david', firstAt: new Date().toISOString(), minutes: 60, place: '', joinUrl: '', count: 12 })).rejects.toThrow();
  });
  it('a colleague who runs a connection sees it, records it, and the participant hears', async () => {
    await as('bob@entruvant.com');
    expect(await api.scheduleConnections({ memberId: 'u-david', firstAt: new Date(Date.now() - 3600e3).toISOString(), minutes: 60, place: '', joinUrl: '', runnerId: 'u-lawrence', count: 2 })).toBe(2);
    await as('lawrence@entruvant.com');
    const [first] = await api.staffConnections();
    await expect(api.recordConnection((await api.staffConnections())[1].id, { status: 'held', progress: 'on_track', sharedNotes: '', privateNotes: '', nextSteps: '', development: '' })).rejects.toThrow();
    await api.recordConnection(first.id, { status: 'held', progress: 'stalled', sharedNotes: 'Honest month', privateNotes: 'Team note', nextSteps: '', development: '' });
    await as('david@avery.family');
    const d = await api.myConnections();
    expect(d.find((c) => c.id === first.id)).toMatchObject({ progress: 'stalled', sharedNotes: 'Honest month' });
    expect(JSON.stringify(d)).not.toContain('Team note');
    expect((await api.notifications()).some((n) => n.kind === 'academy' && n.title.includes('Notes'))).toBe(true);
  });
});

describe('expenses (0056)', () => {
  const claim = { spentOn: '2026-12-01', category: 'travel' as const, description: 'Test taxi', merchant: '', amount: 12.5, currency: 'GBP', noReceiptReason: 'App receipt only' };
  it('staff claim, Operations decides, and nobody else sees the amount', async () => {
    await as('heath@entruvant.com');
    const id = await api.saveExpense(null, claim);
    expect(await api.submitExpenses([id])).toBe(1);
    expect(await api.teamExpenses()).toEqual([]);
    await expect(api.reviewExpense(id, 'approve', '')).rejects.toThrow();
    await as('bob@entruvant.com');
    expect((await api.myExpenses()).some((e) => e.id === id)).toBe(false);
    await as('margaret@avery.family');
    await expect(api.myExpenses()).rejects.toThrow();
    await expect(api.teamExpenses()).rejects.toThrow();
    await as('akash@entruvant.com');
    expect((await api.teamExpenses()).find((e) => e.id === id)).toMatchObject({ amount: 12.5, status: 'submitted', mine: false });
    await expect(api.reviewExpense(id, 'return', ' ')).rejects.toThrow();
    await api.reviewExpense(id, 'approve', '');
    expect(await api.payExpenses([id], 'BACS')).toBe(1);
    await as('heath@entruvant.com');
    expect((await api.myExpenses()).find((e) => e.id === id)).toMatchObject({ status: 'paid', paidRef: 'BACS' });
    await expect(api.deleteExpense(id)).rejects.toThrow();
  });
  it('a claim needs a receipt or a reason, and nobody approves their own', async () => {
    await as('akash@entruvant.com');
    const id = await api.saveExpense(null, { ...claim, noReceiptReason: '' });
    await expect(api.submitExpenses([id])).rejects.toThrow();
    await api.saveExpense(id, claim);
    await api.submitExpenses([id]);
    await expect(api.reviewExpense(id, 'approve', '')).rejects.toThrow();
    expect((await api.teamExpenses()).find((e) => e.id === id)?.mine).toBe(true);
  });
});

describe('admin console, second part (0057)', () => {
  it('the Ops lead sets team roles but never takes away their own Ops role', async () => {
    await as('bob@entruvant.com');
    await expect(api.adminSetTeamRole('u-heath', 'ops')).rejects.toThrow();
    await expect(api.adminOverview()).rejects.toThrow();
    await as('akash@entruvant.com');
    await expect(api.adminSetTeamRole('u-akash', 'sales')).rejects.toThrow();
    await api.adminSetTeamRole('u-bob', 'giving');
    expect((await api.adminPeople()).find((p) => p.id === 'u-bob')?.teamRole).toBe('giving');
    await api.adminSetTeamRole('u-bob', 'delivery');
    expect((await api.adminAuditBetween(new Date().toISOString().slice(0, 10), new Date().toISOString().slice(0, 10))).filter((r) => r.action === 'changed team role')).toHaveLength(2);
  });
  it('the expenses deputy decides the Ops lead\'s own claims and sees nobody else\'s', async () => {
    await as('akash@entruvant.com');
    await expect(api.adminSetExpensesDeputy('u-akash', true)).rejects.toThrow();
    const id = await api.saveExpense(null, { spentOn: '2026-12-02', category: 'office', description: 'Ops claim', merchant: '', amount: 30, currency: 'GBP', noReceiptReason: 'Online order' });
    await api.submitExpenses([id]);
    expect((await api.adminOverview()).deputy).toBeUndefined();
    await api.adminSetExpensesDeputy('u-lawrence', true);
    expect((await api.adminOverview()).deputy).toBe('Lawrence Ho');
    await as('lawrence@entruvant.com');
    const seen = await api.teamExpenses();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((e) => e.userId === 'u-akash')).toBe(true);
    await api.reviewExpense(id, 'approve', '');
    expect(await api.payExpenses([id], 'BACS')).toBe(1);
    await as('heath@entruvant.com');
    expect(await api.teamExpenses()).toEqual([]);
    await as('akash@entruvant.com');
    await api.adminSetExpensesDeputy('u-lawrence', false);
    await as('lawrence@entruvant.com');
    expect(await api.teamExpenses()).toEqual([]);
  });
});

describe('Finance (0058): money is for Operations; Sales quotes; a family sees only a proposal sent to them', () => {
  const draft = { familyId: 'f-avery', prospect: '', title: 'Your next stages', intro: 'Dear family', terms: '', currency: 'GBP', discountPct: 15,
    lines: [{ stage: 'cornerstone' as const, item: 'Cornerstone', billing: 'tm' as const, hours: 10, rate: 300, fixedAmount: 0, discountPct: 0, perYear: false, note: '' }] };
  it('Sales reads the rate card and builds quotes, but sees no costs, budgets, profit or invoices', async () => {
    await as('heath@entruvant.com');
    expect((await api.rateCard()).length).toBeGreaterThan(0);
    await expect(api.saveRate(null, { name: 'x y', unit: 'hour', price: 1, note: '', active: true, position: 0 })).rejects.toThrow();
    expect(await api.financeData()).toBeNull();
    expect(await api.budgets()).toEqual([]);
    expect(await api.invoices()).toEqual([]);
    expect(Object.keys((await api.financeSettings()) ?? {}).sort()).toEqual(['currency', 'discountNeedsOpsOver']);
    await expect(api.saveStaffCost('u-bob', { from: '2027-01-01', costHour: 1 })).rejects.toThrow();
  });
  it('a discount above the policy waits for Operations; the proposal goes only to chosen members; accepting sets up the plan and budget', async () => {
    await as('heath@entruvant.com');
    const qid = await api.saveQuote(null, draft);
    expect((await api.quotes()).find((q) => q.id === qid)?.total).toBe(2550);
    await expect(api.sendQuote(qid, ['u-margaret'])).rejects.toThrow(/Operations/);
    await expect(api.sendQuote(qid, ['u-peter'])).rejects.toThrow();
    await as('akash@entruvant.com');
    await api.approveQuoteDiscount(qid);
    await as('heath@entruvant.com');
    await api.sendQuote(qid, ['u-margaret']);
    await as('david@avery.family');
    expect((await api.myProposals()).some((p) => p.id === qid)).toBe(false);
    await expect(api.decideProposal(qid, true, '')).rejects.toThrow();
    await as('peter@okafor.family');
    expect((await api.myProposals()).some((p) => p.id === qid)).toBe(false);
    await as('margaret@avery.family');
    const mine = (await api.myProposals()).find((p) => p.id === qid)!;
    expect(mine).toBeDefined();
    expect(mine).not.toHaveProperty('dealRef');
    expect(mine).not.toHaveProperty('maxDiscount');
    expect(await api.quotes()).toEqual([]);
    expect(await api.financeData()).toBeNull();
    await api.decideProposal(qid, true, '');
    await as('akash@entruvant.com');
    const b = (await api.budgets()).find((x) => x.familyId === 'f-avery' && x.stage === 'cornerstone')!;
    expect(b.amount).toBeGreaterThanOrEqual(2550);
    expect((await api.hourLines('f-avery')).some((l) => l.item === 'Cornerstone' && l.allocated === 10)).toBe(true);
  });
  it('a capped budget stops more billable time, but not time logged as not billable', async () => {
    await as('akash@entruvant.com');
    const line = (await api.hourLines('f-avery')).find((l) => l.stage === 'blueprint')!;
    await api.saveBudget('f-avery', 'blueprint', { hours: line.billable + 1, amount: 1000, warnPct: 50, cap: true });
    await as('bob@entruvant.com');
    const day = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    await api.logTime({ familyId: 'f-avery', lineId: line.id, workedOn: day, hours: 1, billable: true, note: 'Draft' });
    await expect(api.logTime({ familyId: 'f-avery', lineId: line.id, workedOn: day, hours: 1, billable: true, note: 'More' })).rejects.toThrow(/budget/);
    await api.logTime({ familyId: 'f-avery', lineId: line.id, workedOn: day, hours: 1, billable: false, note: 'More' });
    await as('akash@entruvant.com');
    expect((await api.notifications()).some((n) => n.title === 'A family budget is nearly used')).toBe(true);
  });
  it('Giving, partners and charities see no quotes and no rate card', async () => {
    for (const who of ['lawrence@entruvant.com', 'harbour@partners.entruvant.com', 'eastside@charities.entruvant.com']) {
      await as(who);
      expect(await api.quotes()).toEqual([]);
      expect(await api.rateCard()).toEqual([]);
      expect(await api.financeSettings()).toBeNull();
    }
  });
  it('a claim over the receipt limit needs a receipt', async () => {
    await as('akash@entruvant.com');
    await api.saveFinanceSettings({ expenseReceiptOver: 50 });
    await as('bob@entruvant.com');
    const id = await api.saveExpense(null, { spentOn: '2026-12-01', category: 'meals', description: 'Dinner', merchant: '', amount: 120, currency: 'GBP', noReceiptReason: 'Lost' });
    await expect(api.submitExpenses([id])).rejects.toThrow(/receipt/);
  });
});

describe('Notification centre and staff channels (0059)', () => {
  it('reactions: team only, a fixed set, and a second press takes it back (0060)', async () => {
    await as('margaret@avery.family');
    await expect(api.channelReact({ postId: 'x' }, '👍')).rejects.toThrow();
    await as('bob@entruvant.com');
    const pid = await api.channelPost('ch-general', '', 'React to me');
    await expect(api.channelReact({ postId: pid }, '🤖')).rejects.toThrow();
    expect(await api.channelReact({ postId: pid }, '👍')).toBe(true);
    await as('heath@entruvant.com');
    await api.channelSeen('ch-general');
    const p = (await api.channelFeed('ch-general')).find((x) => x.id === pid)!;
    expect(p.reactions).toEqual([{ emoji: '👍', n: 1, mine: false, names: ['Bob Embury'] }]);
    expect(p.seenBy.map((x) => x.name)).toEqual(['Heath Stone']);
    await as('bob@entruvant.com');
    expect(await api.channelReact({ postId: pid }, '👍')).toBe(false);
    expect((await api.channelFeed('ch-general')).find((x) => x.id === pid)!.reactions).toEqual([]);
  });
  it('families, partners and charities have no channels and cannot post', async () => {
    for (const who of ['margaret@avery.family', 'harbour@partners.entruvant.com', 'eastside@charities.entruvant.com']) {
      await as(who);
      expect(await api.channels()).toEqual([]);
      await expect(api.channelFeed('ch-general')).rejects.toThrow();
      await expect(api.channelPost('ch-general', '', 'Hello')).rejects.toThrow();
    }
  });
  it('only Operations posts in Announcements, pins and adds channels', async () => {
    await as('bob@entruvant.com');
    expect((await api.channels()).map((c) => c.name)).toEqual(['announcements', 'general', 'sales', 'delivery', 'giving']);
    await expect(api.channelPost('ch-announcements', '', 'Hello')).rejects.toThrow(/Only Operations/);
    const pid = await api.channelPost('ch-general', '', 'Bob says hello');
    await expect(api.channelPin(pid, true)).rejects.toThrow();
    await expect(api.channelSave({ name: 'random', about: '', opsOnly: false })).rejects.toThrow();
    await as('akash@entruvant.com');
    await api.channelPin(pid, true);
    expect((await api.channelFeed('ch-general'))[0]).toMatchObject({ id: pid, pinned: true });
    await api.channelSave({ name: 'events', about: 'Dinners', opsOnly: false });
    expect((await api.channels()).some((c) => c.name === 'events')).toBe(true);
  });
  it('a post notifies the team by channel name only, not muted people; reading clears the count', async () => {
    await as('heath@entruvant.com');
    await api.channelSeen('ch-general', true);
    await as('lawrence@entruvant.com');
    await api.channelPost('ch-general', 'Office closed Friday', 'Private detail');
    await as('bob@entruvant.com');
    const n = (await api.notifications()).filter((x) => x.kind === 'channel');
    expect(n.map((x) => x.title)).toEqual(['New post in #general']);
    expect(n[0].link).toBe('/advisor/channels/general');
    const before = (await api.channels()).find((c) => c.name === 'general')!.unread;
    expect(before).toBeGreaterThan(0);
    await api.channelSeen('ch-general');
    expect((await api.channels()).find((c) => c.name === 'general')!.unread).toBe(0);
    await as('heath@entruvant.com');
    expect((await api.notifications()).some((x) => x.kind === 'channel')).toBe(false);
  });
  it('you edit and delete only your own; a reply notifies the author', async () => {
    await as('bob@entruvant.com');
    const pid = await api.channelPost('ch-general', '', 'Mine');
    await as('lawrence@entruvant.com');
    await expect(api.channelEditPost(pid, '', 'Changed')).rejects.toThrow();
    await expect(api.channelDelete({ postId: pid })).rejects.toThrow();
    await api.channelReply(pid, 'Noted');
    await as('bob@entruvant.com');
    expect((await api.notifications()).some((x) => x.title === 'New reply in #general')).toBe(true);
    await api.channelEditPost(pid, 'Title', 'Changed');
    await api.channelDelete({ postId: pid });
    expect((await api.channelFeed('ch-general')).some((p) => p.id === pid)).toBe(false);
  });
  it('notifications can be marked unread, cleared and brought back', async () => {
    await as('bob@entruvant.com');
    const all = await api.notifications();
    const one = all[0].id;
    await api.markNotificationsRead();
    await api.markNotificationsUnread([one]);
    expect((await api.notifications()).filter((x) => !x.read).map((x) => x.id)).toEqual([one]);
    await api.clearNotifications([one]);
    const cleared = (await api.notifications()).find((x) => x.id === one)!;
    expect(cleared).toMatchObject({ cleared: true, read: true });
    await api.markNotificationsUnread([one]);
    expect((await api.notifications()).find((x) => x.id === one)!.read).toBe(true);
    await api.clearNotifications([one], false);
    expect((await api.notifications()).find((x) => x.id === one)!.cleared).toBe(false);
    await api.clearNotifications();
    expect((await api.notifications()).every((x) => x.cleared)).toBe(true);
  });
});
