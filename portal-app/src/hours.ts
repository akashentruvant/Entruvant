// The standard plan from the client journey (same as apply_standard_hours in migration 0025).
// Hours only. Children's Discovery is 8 hours for every two children.
import type { PlanLine } from './data/types';

export function standardPlan(children: number): PlanLine[] {
  const l = (stage: PlanLine['stage'], item: string, allocated: number, allocatedMax?: number, perYear = false, note = ''): PlanLine =>
    ({ stage, item, allocated, allocatedMax, perYear, note });
  return [
    l('snapshot', 'Introductory conversation', 1.5), l('snapshot', 'Legacy Snapshot conversation', 0.5), l('snapshot', 'Reading your Snapshot', 2),
    l('snapshot', 'Writing your Snapshot', 2), l('snapshot', 'Presenting your Snapshot', 1),
    l('discovery', 'Full Discovery conversation', 3), l('discovery', 'Reading your Discovery', 2), l('discovery', 'Writing your Discovery Report', 2),
    l('discovery', 'Presenting your Discovery Report', 1), l('discovery', 'Discovery for your spouse', 8),
    ...(children > 0 ? [l('discovery', 'Discovery for your children', 8 * Math.ceil(children / 2), undefined, false, `${children} ${children === 1 ? 'child' : 'children'}`)] : []),
    l('cornerstone', 'Cornerstone, with your family', 10, 16, false, 'plus travel'), l('blueprint', 'Drafting your Blueprint', 5),
    l('academy', 'Quarterly check-ins', 16, undefined, true), l('academy', 'Coordinating your specialist advisers', 20, 40, true),
    l('mantle', 'The Mantle', 10, 16, false, 'plus travel'),
  ];
}

/** "3 hours", "10 to 16 hours", "16 hours a year" */
export function hoursText(l: Pick<PlanLine, 'allocated' | 'allocatedMax' | 'perYear'>) {
  const range = l.allocatedMax != null && l.allocatedMax !== l.allocated;
  return `${fmtH(l.allocated)}${range ? ` to ${fmtH(l.allocatedMax!)}` : ''} ${!range && l.allocated === 1 ? 'hour' : 'hours'}${l.perYear ? ' a year' : ''}`;
}
export const fmtH = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-GB', { maximumFractionDigits: 2 });
