import type { Stage } from './data/types';

// Fixed programme content. Taken from the existing demo portal.

export const STAGES: { id: Stage; name: string; blurb: string }[] = [
  { id: 'snapshot', name: 'Legacy Snapshot', blurb: 'Fifteen questions and your ten areas, reflected back.' },
  { id: 'discovery', name: 'Discovery', blurb: 'Private conversations with each member of the family.' },
  { id: 'blueprint', name: 'Family Blueprint', blurb: 'What you hold in common, written down.' },
  { id: 'cornerstone', name: 'Cornerstone', blurb: 'Structures that carry the Blueprint.' },
  { id: 'cadence', name: 'Cadence', blurb: 'A rhythm of family meetings that keeps it alive.' },
  { id: 'mantle', name: 'Mantle', blurb: 'Handing on, well.' },
];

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
