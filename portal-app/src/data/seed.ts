import type { DB } from './mock';

// Demo data. Every account's password is "demo2027". Mock backend only.
export const DEMO_PASSWORD = 'demo2027';

export function seed(): DB {
  const now = new Date().toISOString();
  return {
    users: [
      { id: 'u-bob', email: 'bob@entruvant.com', name: 'Bob Embury', role: 'advisor', status: 'active' },
      { id: 'u-heath', email: 'heath@entruvant.com', name: 'Heath Stone', role: 'advisor', status: 'active' },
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
      { id: 'a1', userId: 'u-margaret', familyId: 'f-lau', questionId: 'q01', text: 'We built the business from one shop in 1994. Most of what I know I learned by getting it wrong first.', shareWithFamily: true, updatedAt: now },
      { id: 'a2', userId: 'u-margaret', familyId: 'f-lau', questionId: 'q04', text: 'Money, and whether Samuel wants the business at all.', shareWithFamily: false, updatedAt: now },
      { id: 'a3', userId: 'u-david', familyId: 'f-lau', questionId: 'q06', text: 'Honestly, I am not sure the business would survive the first year.', shareWithFamily: false, updatedAt: now },
    ],
    ratings: [
      { userId: 'u-margaret', familyId: 'f-lau', area: 'Family', now: 6, hope: 8, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-lau', area: 'Legacy', now: 4, hope: 7, updatedAt: now },
    ],
    docs: [
      { id: 'd1', familyId: 'f-lau', title: 'Legacy Snapshot: Margaret', kind: 'snapshot', status: 'published', body: 'What we heard: a builder who wants the next chapter to be chosen, not inherited.\n\nThree threads to pull on in Discovery: the business, the conversation about money, and what Grace and Samuel each want.', createdAt: now, publishedAt: now },
      { id: 'd2', familyId: 'f-lau', title: 'Family Blueprint (working draft)', kind: 'blueprint', status: 'draft', body: 'Draft. Not yet shared with the family.', createdAt: now },
    ],
    messages: [
      { id: 'm1', familyId: 'f-lau', fromUserId: 'u-bob', body: 'Margaret, David: your Snapshots are in Documents. No rush. When you are ready, let us find an hour for Discovery.', at: '2026-12-01T15:00:00Z' },
      { id: 'm2', familyId: 'f-lau', fromUserId: 'u-margaret', body: 'Thank you Bob. Read it twice. Thursday afternoons work for us.', at: '2026-12-02T09:30:00Z' },
    ],
    tasks: [
      { id: 't1', familyId: 'f-lau', title: 'Read your Legacy Snapshot', done: true },
      { id: 't2', familyId: 'f-lau', assigneeId: 'u-david', title: 'Answer the fifteen questions', due: '2026-12-19', done: false },
      { id: 't3', familyId: 'f-lau', title: 'Book your first Discovery conversation', due: '2027-01-15', done: false },
    ],
    introductions: [
      { id: 'i1', partnerId: 'p-cef', familyName: 'The Lindqvist family', contactName: 'Anna Lindqvist', contactEmail: 'anna@example.com', note: 'Met at the autumn dinner. Interested in the spring cohort.', cohortId: 'co-spring27', status: 'contacted', createdAt: '2026-11-20T00:00:00Z' },
    ],
    invitations: [{ code: 'GRACE-2027', userId: 'u-grace', createdAt: now }],
  };
}
