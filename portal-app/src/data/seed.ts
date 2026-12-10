import type { DB } from './mock';
import type { UsageArea } from './types';
import { PATHWAY_COURSES, PATHWAY_LESSONS } from './pathway';

// Demo data. Every account's password is "demo2027". Mock backend only.
export const DEMO_PASSWORD = 'demo2027';

export function seed(): DB {
  const now = new Date().toISOString();
  return {
    users: [
      { id: 'u-akash', email: 'akash@entruvant.com', name: 'Akash Thakrar', role: 'advisor', status: 'active', teamRole: 'ops' },
      { id: 'u-bob', email: 'bob@entruvant.com', name: 'Bob Embury', role: 'advisor', status: 'active', teamRole: 'delivery' },
      { id: 'u-heath', email: 'heath@entruvant.com', name: 'Heath Stone', role: 'advisor', status: 'active', teamRole: 'sales' },
      { id: 'u-lawrence', email: 'lawrence@entruvant.com', name: 'Lawrence Ho', role: 'advisor', status: 'active', teamRole: 'giving' },
      { id: 'u-margaret', email: 'margaret@avery.family', name: 'Margaret Avery', role: 'family', status: 'active', familyId: 'f-avery', relation: 'Parent' },
      { id: 'u-david', email: 'david@avery.family', name: 'David Avery', role: 'family', status: 'active', familyId: 'f-avery', relation: 'Parent' },
      { id: 'u-grace', email: 'grace@avery.family', name: 'Grace Avery', role: 'family', status: 'invited', familyId: 'f-avery', relation: 'Daughter' },
      { id: 'u-peter', email: 'peter@okafor.family', name: 'Peter Okafor', role: 'family', status: 'active', familyId: 'f-okafor', relation: 'Parent' },
      { id: 'u-harbour', email: 'harbour@partners.entruvant.com', name: 'Harbour Forum partnership team', role: 'partner', status: 'active', partnerId: 'p-harbour' },
      { id: 'u-eastside', email: 'eastside@charities.entruvant.com', name: 'Eastside Night Shelter', role: 'charity', status: 'active', charityId: 'c-eastside' },
    ],
    credentials: {
      'u-akash': DEMO_PASSWORD,
      'u-bob': DEMO_PASSWORD,
      'u-heath': DEMO_PASSWORD,
      'u-lawrence': DEMO_PASSWORD,
      'u-margaret': DEMO_PASSWORD,
      'u-david': DEMO_PASSWORD,
      'u-peter': DEMO_PASSWORD,
      'u-harbour': DEMO_PASSWORD,
      'u-eastside': DEMO_PASSWORD,
    },
    families: [
      { id: 'f-avery', name: 'The Avery family', advisorId: 'u-bob', stage: 'discovery', partnerId: 'p-harbour', cohortId: 'co-spring27', createdAt: '2026-10-02T00:00:00Z', givingAdvisorId: 'u-lawrence', tracks: ['family', 'business', 'giving'] },
      { id: 'f-okafor', name: 'The Okafor family', advisorId: 'u-heath', stage: 'snapshot', partnerId: 'p-harbour', cohortId: 'co-spring27', createdAt: '2026-11-12T00:00:00Z', givingAdvisorId: 'u-lawrence' },
    ],
    partners: [{ id: 'p-harbour', name: 'Harbour Forum' }],
    charities: [{ id: 'c-eastside', name: 'Eastside Night Shelter' }],
    cohorts: [
      { id: 'co-spring27', partnerId: 'p-harbour', name: 'Harbour Forum Family Legacy Cohort', season: 'Spring 2027', seats: 40, status: 'registration' },
    ],
    answers: [
      { id: 'a1', userId: 'u-margaret', familyId: 'f-avery', questionId: 'q01', text: 'We built the business from one shop in 1994. Most of what I know I learned by getting it wrong first.', sharedWith: 'family', updatedAt: now },
      { id: 'a2', userId: 'u-margaret', familyId: 'f-avery', questionId: 'q04', text: 'Money, and whether Samuel wants the business at all.', sharedWith: 'advisor', updatedAt: now },
      { id: 'a3', userId: 'u-david', familyId: 'f-avery', questionId: 'q06', text: 'Honestly, I am not sure the business would survive the first year.', sharedWith: 'advisor', updatedAt: now },
    ],
    ratings: [
      { userId: 'u-margaret', familyId: 'f-avery', area: 'Family', now: 6, hope: 8, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-avery', area: 'Legacy', now: 4, hope: 7, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-avery', area: 'Faith', now: 8, hope: 9, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-avery', area: 'Health', now: 5, hope: 8, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-avery', area: 'Business', now: 6, hope: 7, updatedAt: now },
      { userId: 'u-margaret', familyId: 'f-avery', area: 'Giving', now: 6, hope: 8, updatedAt: now },
    ],
    docs: [
      { id: 'd1', familyId: 'f-avery', title: 'Legacy Snapshot: Margaret', kind: 'snapshot', status: 'published', audience: 'family', authorId: 'u-bob', body: 'What we heard: a builder who wants the next chapter to be chosen, not inherited.\n\nThree threads to pull on in Discovery: the business, the conversation about money, and what Grace and Samuel each want.', createdAt: now, publishedAt: now },
      { id: 'd3', familyId: 'f-avery', title: 'Priority Actions: Margaret', kind: 'discovery', status: 'published', audience: 'family', forUserId: 'u-margaret', authorId: 'u-bob', body: 'Written for Margaret.\n\nThe three things to settle first, in the order we would take them, and who in the family each one touches.', file: { name: 'Priority Actions - Margaret.pdf', type: 'application/pdf', size: 3900, data: `${import.meta.env.BASE_URL}demo/priority-actions-margaret.pdf` }, createdAt: now, publishedAt: now, version: 1 },
      { id: 'd2', familyId: 'f-avery', title: 'Family Blueprint (working draft)', kind: 'blueprint', status: 'draft', audience: 'family', authorId: 'u-bob', body: 'Draft. Not yet shared with the family.', createdAt: now },
    ],
    messages: [
      { id: 'm1', familyId: 'f-avery', fromUserId: 'u-bob', body: 'Margaret, David: your Snapshots are in Documents. No rush. When you are ready, let us find an hour for Discovery.', at: '2026-12-01T15:00:00Z' },
      { id: 'm3', familyId: 'f-avery', privateTo: 'u-david', fromUserId: 'u-bob', body: 'David, this thread is just between us. Anything you want to raise before the family conversation, raise it here.', at: '2026-12-02T11:00:00Z' },
      { id: 'm2', familyId: 'f-avery', fromUserId: 'u-margaret', body: 'Thank you Bob. Read it twice. Thursday afternoons work for us.', at: '2026-12-02T09:30:00Z' },
    ],
    tasks: [
      { id: 't1', familyId: 'f-avery', title: 'Read your Legacy Snapshot', done: true, createdBy: 'u-bob', stage: 'discovery' },
      { id: 't2', familyId: 'f-avery', assigneeId: 'u-david', title: 'Answer the fifteen questions', due: '2026-12-19', done: false, createdBy: 'u-bob', stage: 'snapshot', status: 'doing', priority: 'high', notes: 'Take your time with question 9. There is no wrong answer.' },
      { id: 't-team1', familyId: 'f-avery', assigneeId: 'u-heath', visibility: 'team', title: 'Ask Harbour Forum whether the Averys can join the spring cohort', due: '2026-12-12', done: false, createdBy: 'u-bob', priority: 'high', notes: 'Margaret asked on our last call. Only the team sees this.' },
      { id: 't-team2', assigneeId: 'u-lawrence', visibility: 'team', title: 'Draft the Giving one-pager for partner meetings', due: '2026-12-18', done: false, createdBy: 'u-bob', status: 'doing' },
      { id: 't3', familyId: 'f-avery', title: 'Book your first Discovery conversation', due: '2027-01-15', done: false, createdBy: 'u-bob', stage: 'discovery', templateKey: 'disc-book' },
    ],
    taskItems: [
      { id: 'ti1', taskId: 't3', title: 'Pick two dates that suit everyone', done: true, position: 1, createdBy: 'u-bob' },
      { id: 'ti2', taskId: 't3', title: 'Tell Bob who will join', done: false, position: 2, createdBy: 'u-bob' },
    ],
    taskComments: [
      { id: 'tc1', taskId: 't3', authorId: 'u-margaret', body: 'Thursday afternoons work best for both of us.', at: '2026-12-03T10:00:00Z' },
    ],
    introductions: [
      { id: 'i1', partnerId: 'p-harbour', familyName: 'The Lindqvist family', contactName: 'Anna Lindqvist', contactEmail: 'anna@example.com', note: 'Met at the autumn dinner. Interested in the spring cohort.', cohortId: 'co-spring27', status: 'contacted', createdAt: '2026-11-20T00:00:00Z' },
    ],
    invitations: [{ code: 'GRACE-2027', userId: 'u-grace', createdAt: now }],
    // Sample Academy content, for the demo only. Replace with Bob's courses.
    courses: [
      { id: 'c-snap', stage: 'snapshot', title: 'Beginning well', summary: 'Why families who plan the people, not only the money, carry a legacy further.' },
      { id: 'c-disc', stage: 'discovery', title: 'Talking about hard things', summary: 'How to have the conversations most families avoid.' },
      { id: 'c-corn', stage: 'cornerstone', title: 'Preparing for Cornerstone', summary: 'What to expect from the gathering, and how to arrive ready.' },
      { id: 'c-blue', stage: 'blueprint', title: 'Living the Blueprint', summary: 'Turning the family’s written direction into daily choices.' },
      { id: 'c-acad', stage: 'academy', title: 'Leadership for the next generation', summary: 'Stewardship, decision-making and service, for those taking on more.' },
      ...PATHWAY_COURSES,
    ],
    lessons: [
      ...PATHWAY_LESSONS,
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
      { userId: 'u-margaret', familyId: 'f-avery', lessonId: 'l1', completedAt: '2026-11-20T10:00:00Z' },
      { userId: 'u-margaret', familyId: 'f-avery', lessonId: 'l2', completedAt: '2026-11-21T10:00:00Z' },
      { userId: 'u-margaret', familyId: 'f-avery', lessonId: 'l3', completedAt: '2026-11-21T10:30:00Z', response: 'Eating Sunday dinner together, and still arguing about the business with love.' },
    ],
    usage: (() => {
      // Two weeks of believable use for the Avery family; Grace has not signed in.
      const out: { id: string; userId: string; familyId: string; area: UsageArea; at: string }[] = [];
      const day = (d: number, h: number) => new Date(Date.UTC(2026, 11, 8 - d, h, 10)).toISOString();
      const add = (userId: string, d: number, h: number, areas: UsageArea[]) => {
        out.push({ id: `ue${out.length}`, userId, familyId: 'f-avery', area: 'sign_in', at: day(d, h) });
        areas.forEach((a, i) => out.push({ id: `ue${out.length}`, userId, familyId: 'f-avery', area: a, at: day(d, h).replace(':10:', `:${12 + i * 4}:`) }));
      };
      add('u-margaret', 0, 9, ['home', 'tasks', 'giving']); add('u-margaret', 2, 19, ['home', 'answers', 'answers', 'areas']);
      add('u-margaret', 5, 8, ['home', 'academy']); add('u-margaret', 9, 20, ['home', 'giving', 'documents']);
      add('u-david', 3, 21, ['home', 'giving', 'messages']); add('u-david', 12, 7, ['home', 'documents']);
      add('u-peter', 15, 18, ['home']);
      return out.map((e) => ({ ...e, familyId: e.userId === 'u-peter' ? 'f-okafor' : e.familyId }));
    })(),
    audit: [
      { id: 'e1', at: '2026-12-01T14:55:00Z', actorId: 'u-bob', actorName: 'Bob Embury', familyId: 'f-avery', action: 'published_document', target: 'Legacy Snapshot: Margaret', targetId: 'd1' },
    ],
    outbox: [],
    // Sample Giving Strategy (B2): the split is in percentages only. No amounts are ever stored.
    givingStrategies: [
      {
        id: 'gs1', familyId: 'f-avery', version: 1, status: 'shared', title: 'The Avery Family Giving Strategy', createdBy: 'u-lawrence',
        createdAt: '2026-11-25T00:00:00Z', sharedAt: '2026-12-01T09:00:00Z',
        purpose: 'We give so that young people with the will to learn are never held back by the means, and so that our children and grandchildren learn to give together, with joy and with care.',
        principles: [
          'Together: Big decisions are made as a family, once a year.',
          'Close enough to see: We give where we can visit, serve and know names.',
          'Steady, not splashy: Fewer, longer relationships over many small gifts.',
          'Every voice: Grace and Samuel direct their own share from 2027.',
          'With joy: Giving is a gift to us too. We celebrate it at The Mantle.',
        ].join('\n'),
      },
    ],
    givingAreas: [
      {
        id: 'ga1', strategyId: 'gs1', position: 1, name: 'Education access', percent: 45, champions: 'Margaret, Grace',
        description: 'Young people with the will but not the means, in Vancouver and in Penang, where David’s family is from.',
        organisations: 'Pathways Scholars Fund · Vancouver · Four-year bursaries for first-generation students\nPenang Learning Trust · Penang · Secondary school fees and mentors',
        success: '40 students supported each year\nGrace meets two scholars every year\nA visit to Penang in 2027',
        nextStep: 'Lawrence to confirm due diligence on the Penang Learning Trust by 18 December.',
      },
      {
        id: 'ga2', strategyId: 'gs1', position: 2, name: 'Hunger and homelessness', percent: 30, champions: 'Samuel, David',
        description: 'Practical help close to home, where the family can serve in person as well as give.',
        organisations: 'Eastside Night Shelter · Vancouver · Meals, beds and a winter outreach van\nHarvest Table Food Bank · Burnaby · Weekly family food boxes',
        success: 'Twelve meals served in person\nOne multi-year grant, not many small ones\nSamuel joins the shelter’s youth board',
        nextStep: 'Samuel to visit Harvest Table with David in January.',
      },
      {
        id: 'ga3', strategyId: 'gs1', position: 3, name: 'Faith communities abroad', percent: 25, champions: 'David, Margaret',
        description: 'Long-standing relationships with churches the family has supported for twenty years.',
        organisations: 'Grace Chapel Kuala Lumpur · Malaysia · Youth ministry and community meals\nHope Fellowship Manila · Philippines · Pastoral training and a school library',
        success: 'Three relationships, deepened rather than widened\nA shared report each Mantle\nOne visit by the family every two years',
        nextStep: 'David to write to both pastors with the family’s purpose in January.',
      },
    ],
    givingReviews: [{ strategyId: 'gs1', userId: 'u-david', decision: 'agreed', at: '2026-12-02T18:00:00Z' }],
    givingComments: [
      { id: 'gc1', strategyId: 'gs1', authorId: 'u-david', body: 'This reads like us. Happy with it as it stands.', at: '2026-12-02T18:01:00Z' },
    ],
    ddRequests: [
      {
        id: 'dd1', familyId: 'f-avery', requestedBy: 'u-margaret', organisation: 'Pathways Scholars Fund', location: 'Vancouver, Canada', website: '',
        considering: 'Multi-year grant', areas: ['Governance and leadership', 'Financial health', 'Evidence of impact'], timing: 'standard', shareWith: 'family',
        note: '', stage: 'report_ready', due: '2026-10-30', createdAt: '2026-10-02T00:00:00Z', updatedAt: '2026-10-30T00:00:00Z',
        findings: [
          { area: 'Governance and leadership', rating: 'strong', note: 'Independent board of seven; founder steps back as chair in 2027.' },
          { area: 'Financial health', rating: 'strong', note: 'Twelve months of reserves; audited accounts for five years.' },
          { area: 'Evidence of impact', rating: 'questions', note: 'Strong graduation rates; tracking after graduation is still informal.' },
        ],
        view: 'Recommended, with a request for alumni tracking as a grant condition.',
      },
      {
        id: 'dd2', familyId: 'f-avery', requestedBy: 'u-margaret', organisation: 'Penang Learning Trust', location: 'Penang, Malaysia', website: '',
        considering: 'Scholarship fund', areas: ['Governance and leadership', 'Use of funds', 'Safeguarding', 'Faith alignment'], timing: 'standard',
        shareWith: 'family', note: '', stage: 'research', due: '2026-12-18', findings: [], view: '', createdAt: '2026-11-20T00:00:00Z', updatedAt: '2026-11-25T00:00:00Z',
      },
    ],
  };
}
