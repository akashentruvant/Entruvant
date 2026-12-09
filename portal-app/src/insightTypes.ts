import type { Stage } from './data/types';

export type InsightBlock =
  | { t: 'p' | 'h2' | 'h3'; text: string }
  | { t: 'brief'; items: string[] }
  | { t: 'list'; ordered: boolean; items: string[] }
  | { t: 'quote'; text: string; cite: string }
  | { t: 'figure'; title: string; items: string[]; note: string; source: string }
  | { t: 'sources'; items: { label: string; url: string }[] };

/** An entruvant.com article, imported by scripts/import-insights.py. */
export interface Insight {
  slug: string;
  title: string;
  dek: string;
  /** The part of the journey it belongs to, as the website labels it. */
  kicker: string;
  date: string;
  minutes: number;
  image: string;
  imageAlt: string;
  blocks: InsightBlock[];
  url: string;
}

export interface InsightMark { slug: string; readAt?: string; savedAt?: string }
export interface InsightCount { slug: string; readers: number; saves: number }

const KICKER_STAGE: Record<string, Stage | 'giving'> = {
  'Legacy Snapshot': 'snapshot', Discovery: 'discovery', Cornerstone: 'cornerstone', 'Your Blueprint': 'blueprint',
  'Entruvant Academy': 'academy', 'The Mantle': 'mantle', 'The Entruvant Cadence': 'cadence', 'Giving and Stewardship': 'giving',
};
export const insightStage = (a: Insight) => KICKER_STAGE[a.kicker];
