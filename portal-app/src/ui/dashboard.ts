import type { Stage } from '../data/types';

/** Journey order. Must match the journey_stage enum. */
export const STAGE_ORDER: Stage[] = ['snapshot', 'discovery', 'cornerstone', 'blueprint', 'academy', 'mantle', 'cadence'];

/** Days in a stage after which a family is listed as needing attention. Must match stage_alert_days() in 0045.
 *  A first guess until the team sets them; Academy and Cadence run for a year or more. */
export const STAGE_ALERT_DAYS: Record<Stage, number | null> = {
  snapshot: 30, discovery: 60, cornerstone: 45, blueprint: 45, academy: null, mantle: 60, cadence: null,
};
