import type { Stage } from './data/types';

// Fixed programme content. Taken from the existing demo portal.

// Order agreed on the TechVision initial call (8 Dec 2026).
export const STAGES: { id: Stage; name: string; blurb: string }[] = [
  { id: 'snapshot', name: 'Legacy Snapshot', blurb: 'Free. Fifteen questions and your ten areas, reflected back.' },
  { id: 'discovery', name: 'Discovery', blurb: 'Private conversations with each member, ending in your foundational document.' },
  { id: 'cornerstone', name: 'Cornerstone', blurb: 'An in-person gathering where the family aligns.' },
  { id: 'blueprint', name: 'Family Blueprint', blurb: 'Your direction, roles, standards and priorities, written down.' },
  { id: 'academy', name: 'Academy', blurb: 'Learning paths for each person, linked to the Blueprint.' },
  { id: 'mantle', name: 'Mantle', blurb: 'The annual review: scorecard, revision and celebration.' },
  { id: 'cadence', name: 'Cadence', blurb: 'Your rhythm of family meetings, at the pace you choose.' },
];

// Default tasks created for a family when it enters a stage.
// assignTo 'each' = one task per active member; 'family' = one shared task.
export const STAGE_TASKS: Record<Stage, { key: string; title: string; assignTo: 'each' | 'family'; dueDays?: number }[]> = {
  snapshot: [
    { key: 'snap-questions', title: 'Answer your fifteen questions', assignTo: 'each', dueDays: 14 },
    { key: 'snap-areas', title: 'Rate your ten areas', assignTo: 'each', dueDays: 14 },
  ],
  discovery: [
    { key: 'disc-read', title: 'Read your Legacy Snapshot', assignTo: 'each' },
    { key: 'disc-book', title: 'Book your first Discovery conversation', assignTo: 'family', dueDays: 21 },
    { key: 'disc-docs', title: 'Upload anything your advisor asked for', assignTo: 'family' },
  ],
  cornerstone: [
    { key: 'corn-travel', title: 'Confirm travel and dietary needs', assignTo: 'each', dueDays: 30 },
    { key: 'corn-pre', title: 'Complete the pre-Cornerstone reading', assignTo: 'each' },
  ],
  blueprint: [
    { key: 'blue-review', title: 'Review the draft Blueprint', assignTo: 'each', dueDays: 14 },
    { key: 'blue-sign', title: 'Agree the final Blueprint together', assignTo: 'family' },
  ],
  academy: [{ key: 'acad-start', title: 'Start your first Academy course', assignTo: 'each' }],
  mantle: [
    { key: 'mant-score', title: 'Complete your annual scorecard', assignTo: 'each', dueDays: 21 },
    { key: 'mant-date', title: 'Set a date for the Mantle review', assignTo: 'family' },
  ],
  cadence: [{ key: 'cad-freq', title: 'Choose how often the family meets', assignTo: 'family' }],
};

export const stageIndex = (s: Stage) => STAGES.findIndex((x) => x.id === s);
export const stageName = (s: Stage) => STAGES[stageIndex(s)]?.name ?? s;

export const AREAS = [
  'Faith',
  'Family',
  'Health',
  'Business',
  'Life balance',
  'Giving',
  'Next generation',
  'Wealth',
  'Community',
  'Legacy',
];

export const QUESTIONS: { id: string; area: string; text: string }[] = [
  { id: 'q01', area: 'Life', text: 'Your story so far' },
  { id: 'q02', area: 'Life', text: 'What success means to you now' },
  { id: 'q03', area: 'Family', text: 'What you hope your children carry forward' },
  { id: 'q04', area: 'Family', text: 'Where your family finds it hard to talk' },
  { id: 'q05', area: 'Business', text: 'What the business needs from the next generation' },
  { id: 'q06', area: 'Business', text: 'What happens if you step back tomorrow' },
  { id: 'q07', area: 'Faith', text: 'How faith shapes your decisions' },
  { id: 'q08', area: 'Wealth', text: 'What money has made easier, and harder' },
  { id: 'q09', area: 'Next generation', text: 'How ready you think the next generation is' },
  { id: 'q10', area: 'Giving', text: 'When your family gives, what do you most hope it achieves?' },
  { id: 'q11', area: 'Legacy', text: 'What you would want your grandchildren to say' },
  { id: 'q12', area: 'Legacy', text: 'One thing you would change this year' },
  { id: 'q13', area: 'Health', text: 'What would change if your health changed' },
  { id: 'q14', area: 'Community', text: 'The people and places you feel responsible for' },
  { id: 'q15', area: 'Life balance', text: 'What you would do with one more free day a week' },
];
