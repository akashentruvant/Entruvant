import type { SpecialistArea, SpecialistRequestStatus } from '../data/types';

/** Must match the area check in 0034. */
export const AREA: Record<SpecialistArea, string> = {
  technology: 'Technology and cyber security',
  legal: 'Legal',
  tax: 'Tax',
  philanthropy: 'Philanthropy',
  investment: 'Investment',
  family_office: 'Family office',
  governance: 'Family governance',
  wellbeing: 'Wellbeing',
  education: 'Education',
  property: 'Property',
  other: 'Other',
};

export const REQ_STATUS: Record<SpecialistRequestStatus, { family: string; team: string }> = {
  requested: { family: 'With our team', team: 'New' },
  introduced: { family: 'Introduction made', team: 'Introduced' },
  declined: { family: 'Not taken forward', team: 'Declined' },
  closed: { family: 'Closed', team: 'Closed' },
};

/** Why a firm is or is not shown to families. Must match specialist_listed() in 0044. */
export function listing(f: { active: boolean; commercial: string | null; checkedOn?: string }, today = new Date()): { shown: boolean; note: string } {
  if (!f.active) return { shown: false, note: 'Hidden from families' };
  if (f.commercial === null) return { shown: false, note: 'Hidden: our relationship is not stated yet' };
  if (!f.checkedOn) return { shown: false, note: 'Hidden: no check date' };
  const months = (today.getTime() - new Date(`${f.checkedOn}T12:00:00`).getTime()) / (30.44 * 864e5);
  if (months > 18) return { shown: false, note: 'Hidden: last checked over 18 months ago' };
  if (months >= 12) return { shown: true, note: 'Shown; a fresh check is due' };
  return { shown: true, note: '' };
}

export const checkedLabel = (iso?: string) => (iso ? `Checked by Entruvant, ${new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` : '');
