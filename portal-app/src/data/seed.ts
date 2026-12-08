import type { DB } from './mock';

// Demo data. Every account's password is "demo2027". Mock backend only.
export const DEMO_PASSWORD = 'demo2027';

export function seed(): DB {
  const now = new Date().toISOString();
  return {
    users: [
      { id: 'u-bob', email: 'bob@entruvant.com', name: 'Bob Embury', role: 'advisor', status: 'active', teamRole: 'delivery' },
      { id: 'u-heath', email: 'heath@entruvant.com', name: 'Heath Stone', role: 'advisor', status: 'active', teamRole: 'sales' },
      { id: 'u-margaret', email: 'margaret@lau.family', name: 'Margaret Lau', role: 'family', status: 'active', familyId: 'f-lau', relation: 'Parent' },
      { id: 'u-david', email: 'david@lau.family', name: 'David Lau', role: 'family', status: 'active', familyId: 'f-lau', relation: 'Parent' },
      { id: 'u-grace', email: 'grace@lau.family', name: 'Grace Lau', role: 'family', status: 'invited', familyId: 'f-lau', relation: 'Daughter' },
      { id: 'u-peter', email: 'peter@okafor.family', name: 'Peter Okafor', role: 'family', status: 'active', familyId: 'f-okafor', relation: 'Parent' },
      { id: 'u-cef', email: 'cef@partners.entruvant.com', name: 'CEF partnership team', role: 'partner', status: 'active', partnerId: 'p-cef' },
      { id: 'u-eastside', email: 'eastside@charities.entruvant.com', name: 'Eastside Night Shelter', role: 'charity', status: 'active', charityId: 'c-eastside' },
    ],
    credentials: {
      'u-bob': DEMO_PASSWORD,
      'u-heath': DEMO_PASSWORD,
      'u-margaret': DEMO_PASSWORD,
      'u-david': DEMO_PASSWORD,
      'u-peter': DEMO_PASSWORD,
      'u-cef': DEMO_PASSWORD,
      'u-eastside': DEMO_PASSWORD,
    },
    families: [
      { id: 'f-lau', name: 'The Lau family', advisorId: 'u-bob', stage: 'discovery', partnerId: 'p-cef', cohortId: 'co-spring27', createdAt: '2026-10-02T00:00:00Z' },
      { id: 'f-okafor', name: 'The Okafor family', advisorId: 'u-heath', stage: 'snapshot', partnerId: 'p-cef', cohortId: 'co-spring27', createdAt: '2026-11-12T00:00:00Z' },
    ],
    partners: [{ id: 'p-cef', name: 'CEF' }],
    charities: [{ id: 'c-eastside', name: 'Eastside Night Shelter' }],
    cohorts: [
      { id: 'co-spring27', partnerId: 'p-cef', name: 'CEF Family Legacy Cohort', season: 'Spring 2027', seats: 40, status: 'registration' },
    ],
    answers: [
      { id: 'a1', userId: 'u-margaret', familyId: 'f-lau', questionId: 'q01', text: 'We built the business from one shop in 1994. Most of what I know I learned by getting it wrong first.', sharedWith: 'family', updatedAt: now },
      { id: 'a2', userId: 'u-margaret', familyId: 'f-lau', questionId: 'q04', text: 'Money, and whether Samuel wants the business at all.', sharedWith: 'advisor', updatedAt: now },
      { id: 'a3', userId: 'u-david', familyId: 'f-lau', questionId: 'q06', text: 'Honestly, I am not sure the business would survive the first year.', sharedWith: 'advisor', updatedAt: now },
    ],
    ratings: [
      { userId: 'u-margaret', familyId: 'f-lau', area: 'Family', now: 6, hope: 8, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-lau', area: 'Legacy', now: 4, hope: 7, updatedAt: now },
    ],
    docs: [
      { id: 'd1', familyId: 'f-lau', title: 'Legacy Snapshot: Margaret', kind: 'snapshot', status: 'published', audience: 'family', authorId: 'u-bob', body: 'What we heard: a builder who wants the next chapter to be chosen, not inherited.\n\nThree threads to pull on in Discovery: the business, the conversation about money, and what Grace and Samuel each want.', createdAt: now, publishedAt: now },
      { id: 'd2', familyId: 'f-lau', title: 'Family Blueprint (working draft)', kind: 'blueprint', status: 'draft', audience: 'family', authorId: 'u-bob', body: 'Draft. Not yet shared with the family.', createdAt: now },
    ],
    messages: [
      { id: 'm1', familyId: 'f-lau', fromUserId: 'u-bob', body: 'Margaret, David: your Snapshots are in Documents. No rush. When you are ready, let us find an hour for Discovery.', at: '2026-12-01T15:00:00Z' },
      { id: 'm3', familyId: 'f-lau', privateTo: 'u-david', fromUserId: 'u-bob', body: 'David, this thread is just between us. Anything you want to raise before the family conversation, raise it here.', at: '2026-12-02T11:00:00Z' },
      { id: 'm2', familyId: 'f-lau', fromUserId: 'u-margaret', body: 'Thank you Bob. Read it twice. Thursday afternoons work for us.', at: '2026-12-02T09:30:00Z' },
    ],
    tasks: [
      { id: 't1', familyId: 'f-lau', title: 'Read your Legacy Snapshot', done: true, createdBy: 'u-bob', stage: 'discovery' },
      { id: 't2', familyId: 'f-lau', assigneeId: 'u-david', title: 'Answer the fifteen questions', due: '2026-12-19', done: false, createdBy: 'u-bob', stage: 'snapshot', status: 'doing', priority: 'high', notes: 'Take your time with question 9. There is no wrong answer.' },
      { id: 't3', familyId: 'f-lau', title: 'Book your first Discovery conversation', due: '2027-01-15', done: false, createdBy: 'u-bob', stage: 'discovery', templateKey: 'disc-book' },
    ],
    taskItems: [
      { id: 'ti1', taskId: 't3', title: 'Pick two dates that suit everyone', done: true, position: 1, createdBy: 'u-bob' },
      { id: 'ti2', taskId: 't3', title: 'Tell Bob who will join', done: false, position: 2, createdBy: 'u-bob' },
    ],
    taskComments: [
      { id: 'tc1', taskId: 't3', authorId: 'u-margaret', body: 'Thursday afternoons work best for both of us.', at: '2026-12-03T10:00:00Z' },
    ],
    introductions: [
      { id: 'i1', partnerId: 'p-cef', familyName: 'The Lindqvist family', contactName: 'Anna Lindqvist', contactEmail: 'anna@example.com', note: 'Met at the autumn dinner. Interested in the spring cohort.', cohortId: 'co-spring27', status: 'contacted', createdAt: '2026-11-20T00:00:00Z' },
    ],
    invitations: [{ code: 'GRACE-2027', userId: 'u-grace', createdAt: now }],
    // Sample Academy content, for the demo only. Replace with Bob's courses.
    courses: [
      { id: 'c-snap', stage: 'snapshot', title: 'Beginning well', summary: 'Why families who plan the people, not only the money, carry a legacy further.' },
      { id: 'c-disc', stage: 'discovery', title: 'Talking about hard things', summary: 'How to have the conversations most families avoid.' },
      { id: 'c-corn', stage: 'cornerstone', title: 'Preparing for Cornerstone', summary: 'What to expect from the gathering, and how to arrive ready.' },
      { id: 'c-blue', stage: 'blueprint', title: 'Living the Blueprint', summary: 'Turning the family’s written direction into daily choices.' },
      { id: 'c-acad', stage: 'academy', title: 'Leadership for the next generation', summary: 'Stewardship, decision-making and service, for those taking on more.' },
    ],
    lessons: [
      { id: 'l1', courseId: 'c-snap', order: 1, title: 'Welcome from Bob', kind: 'video', minutes: 6, body: 'An introduction to the Entruvant journey and what the Snapshot is for. (Video to be recorded.)' },
      { id: 'l2', courseId: 'c-snap', order: 2, title: 'Why most transitions fail', kind: 'reading', minutes: 8, body: 'Most families plan where wealth goes. Fewer prepare the people who will carry it. This short reading sets out the three patterns we see most often, and what families who succeed do differently.' },
      { id: 'l3', courseId: 'c-snap', order: 3, title: 'Your first reflection', kind: 'assignment', body: 'In a paragraph: what is one thing you hope your family is still doing in thirty years?' },
      { id: 'l4', courseId: 'c-disc', order: 1, title: 'Listening before advising', kind: 'reading', minutes: 10, body: 'Discovery works when every voice is heard before anything is decided. Here is how the conversations are structured, and why each person meets their advisor alone first.' },
      { id: 'l5', courseId: 'c-disc', order: 2, title: 'A conversation you have been putting off', kind: 'assignment', body: 'Name one conversation you have been avoiding. What would make it easier to start? Only your advisor sees this.' },
      { id: 'l6', courseId: 'c-corn', order: 1, title: 'What happens at Cornerstone', kind: 'video', minutes: 12, body: 'A walk-through of the gathering. (Video to be recorded.)' },
      { id: 'l7', courseId: 'c-blue', order: 1, title: 'Reading your Blueprint', kind: 'reading', minutes: 7, body: 'How the Blueprint is organised: direction, roles, standards, priorities.' },
      { id: 'l8', courseId: 'c-acad', order: 1, title: 'Stewardship, not ownership', kind: 'reading', minutes: 9, body: 'What it means to hold something on behalf of others.' },
    ],
    progress: [
      { userId: 'u-margaret', familyId: 'f-lau', lessonId: 'l1', completedAt: '2026-11-20T10:00:00Z' },
      { userId: 'u-margaret', familyId: 'f-lau', lessonId: 'l2', completedAt: '2026-11-21T10:00:00Z' },
      { userId: 'u-margaret', familyId: 'f-lau', lessonId: 'l3', completedAt: '2026-11-21T10:30:00Z', response: 'Eating Sunday dinner together, and still arguing about the business with love.' },
    ],
    audit: [
      { id: 'e1', at: '2026-12-01T14:55:00Z', actorId: 'u-bob', actorName: 'Bob Embury', familyId: 'f-lau', action: 'published_document', target: 'Legacy Snapshot: Margaret', targetId: 'd1' },
    ],
    outbox: [],
  };
}
