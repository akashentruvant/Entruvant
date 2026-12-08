import type { Stage } from './data/types';

// Fixed programme content. Taken from the existing demo portal.

// Order agreed on the TechVision initial call (8 Dec 2026).
// The Entruvant Journey, in entruvant.com's own words (entruvant.com/journey). Keep in step with the site.
// Each stage is paid in full before it begins, so families see a stage's work only once they reach it.
export const STAGES: { id: Stage; name: string; step: string; blurb: string }[] = [
  { id: 'snapshot', name: 'Legacy Snapshot', step: 'Start here', blurb: 'Fifteen questions, about one hour, complimentary. A written Snapshot in your own words.' },
  { id: 'discovery', name: 'Discovery', step: 'Stage 1', blurb: 'Confidential conversations: 100 questions across 10 areas of life. Your own Discovery Report.' },
  { id: 'cornerstone', name: 'Cornerstone', step: 'Stage 2', blurb: 'A weekend of prayer, shared adventure and real work that brings your family together.' },
  { id: 'blueprint', name: 'Blueprint', step: 'After Stage 2', blurb: 'Roughed out at Cornerstone, finalized within two weeks: roles, responsibilities and an action calendar.' },
  { id: 'academy', name: 'Entruvant Academy', step: 'Stage 3', blurb: 'Every person growing into their role, month by month, around their Blueprint objectives.' },
  { id: 'mantle', name: 'The Mantle', step: 'Stage 4', blurb: 'Where the year is celebrated, Blueprints are reviewed, and the next one begins.' },
  { id: 'cadence', name: 'The Entruvant Cadence', step: 'Year two', blurb: 'An annual review that keeps your family connected and moves your Blueprint to its next version.' },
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

/**
 * How each stage is described on entruvant.com, with the same photo the website uses, so a
 * family can read ahead. Copy taken from the website; images bundled in public/img/journey.
 */
export const STAGE_PAGE: Record<Stage, { url: string; img: string; pos: string; about: string }> = {
  snapshot: { url: 'https://www.entruvant.com/journey/snapshot/', img: '/img/journey/gen2.webp', pos: '35% 40%',
    about: 'Fifteen questions to see where you stand and whether Discovery is right for you. About an hour, nothing to prepare, complimentary. You receive a written Snapshot in your own words.' },
  discovery: { url: 'https://www.entruvant.com/journey/discovery/', img: '/img/journey/cn_table.webp', pos: '45% 35%',
    about: 'A confidential exploration of the personal, family and business issues that matter most. 100 questions across 10 areas of life, about three hours each: you first, then your spouse, then adult children if you wish.' },
  cornerstone: { url: 'https://www.entruvant.com/journey/cornerstone/', img: '/img/journey/in_pray.webp', pos: '50% 35%',
    about: 'One weekend at a specially chosen location: prayer, shared adventure and real work. What Discovery uncovered becomes a covenant and a Blueprint everyone owns.' },
  blueprint: { url: 'https://www.entruvant.com/journey/blueprint/', img: '/img/journey/bk_plan.webp', pos: '55% 35%',
    about: 'Your vision, mission, principles, values and every promise, in one written plan with schedules, roles and responsibilities. Roughed out at Cornerstone, finalized within two weeks.' },
  academy: { url: 'https://www.entruvant.com/journey/academy/', img: '/img/journey/mentor.webp', pos: '50% 35%',
    about: 'A standing monthly appointment for each person, an agenda built around the actions they own, and development chosen for the role they are growing into. Progress is recorded every month.' },
  mantle: { url: 'https://www.entruvant.com/journey/mantle/', img: '/img/journey/walk3.webp', pos: '30% 40%',
    about: 'A weekend together where the year is celebrated, every person is named, Blueprints are read against what actually happened, and direction is set for the year ahead.' },
  cadence: { url: 'https://www.entruvant.com/journey/cadence/', img: '/img/journey/cn_walk.webp', pos: '55% 30%',
    about: 'Review, redraft, deliver, review again. An annual rhythm that keeps your family connected and moves your Blueprint to its next version.' },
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
