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

export const checkedLabel = (iso?: string) => (iso ? `Checked by Entruvant, ${new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` : '');
