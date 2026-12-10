import type { SpecialistArea, SpecialistRequestStatus } from '../data/types';

/** What our trusted partners cover, grouped as families think about it. Must match the area check in 0048. */
export const AREA_GROUPS: { group: string; areas: [SpecialistArea, string, string][] }[] = [
  { group: 'Wealth and structure', areas: [
    ['legal', 'Trusts, estates and family law', 'Wills, trusts, prenuptial agreements, a family constitution in legal form'],
    ['tax', 'Tax and cross-border planning', 'Several countries, residence changes, gifts between generations'],
    ['investment', 'Investment and wealth management', 'Independent advice, a second opinion, consolidating managers'],
    ['banking', 'Private banking and lending', 'Lending against assets, banking across countries'],
    ['accounting', 'Accounting and consolidated reporting', 'One view of everything the family owns'],
    ['insurance', 'Insurance and risk', 'Homes, art, life, liability, kidnap and ransom'],
    ['family_office', 'Family office set-up and services', 'Single or multi-family office, outsourced chief investment officer'],
    ['succession', 'Business succession, sale and valuation', 'Passing on or selling the business, valuations, boards'],
    ['residency', 'Residency, citizenship and relocation', 'Moving countries, second residence, schooling on arrival'],
  ] },
  { group: 'Family and the next generation', areas: [
    ['governance', 'Family governance and councils', 'Family meetings, councils, decision rules'],
    ['mediation', 'Family mediation', 'Disagreement between siblings, generations or in-laws'],
    ['next_gen', 'Next-generation development', 'Coaching, internships, readiness to inherit and lead'],
    ['education', 'Education and school placement', 'Schools, universities, tutors, learning support'],
    ['counselling', 'Marriage and family counselling', 'Christian counsellors for couples and families'],
    ['later_life', 'Later life and elder care', 'Care at home, capacity, powers of attorney'],
    ['special_needs', 'Special needs planning', 'Lifetime care, trusts and support for a family member'],
  ] },
  { group: 'Giving and faith', areas: [
    ['philanthropy', 'Philanthropy and foundations', 'Setting up a foundation or donor-advised fund, grant-making'],
    ['faith_investing', 'Biblically responsible investing', 'Investing in line with the family’s faith and values'],
    ['pastoral', 'Pastoral care and spiritual direction', 'A pastor or spiritual director outside the family’s church'],
  ] },
  { group: 'Health and wellbeing', areas: [
    ['medical', 'Private medical and executive health', 'A family doctor on call, health checks, second opinions'],
    ['wellbeing', 'Wellbeing and mental health', 'Counselling, burnout, anxiety, support for young adults'],
    ['recovery', 'Addiction and recovery', 'Discreet help for a family member, and for the family'],
  ] },
  { group: 'Security and privacy', areas: [
    ['technology', 'Cyber security and technology', 'Home networks, devices, household staff, after a breach'],
    ['security', 'Personal and travel security', 'Protection, risk reviews for homes and travel'],
    ['reputation', 'Reputation, privacy and media', 'Keeping out of the press, removing personal information'],
  ] },
  { group: 'Homes and assets', areas: [
    ['property', 'Property and estates', 'Buying, building and managing homes and estates'],
    ['household', 'Household staff', 'Hiring and vetting staff, contracts, payroll'],
    ['art', 'Art, collections and valuables', 'Valuation, care, lending, passing collections on'],
    ['aviation_marine', 'Aviation and yachts', 'Owning, chartering and crewing aircraft and boats'],
    ['travel', 'Travel and concierge', 'Family travel, events, hard-to-get arrangements'],
  ] },
  { group: 'Other', areas: [['other', 'Other', 'Anything not listed']] },
];

export const AREA = Object.fromEntries(AREA_GROUPS.flatMap((g) => g.areas.map(([k, l]) => [k, l]))) as Record<SpecialistArea, string>;
export const AREA_HINT = Object.fromEntries(AREA_GROUPS.flatMap((g) => g.areas.map(([k, , h]) => [k, h]))) as Record<SpecialistArea, string>;
export const AREA_GROUP = Object.fromEntries(AREA_GROUPS.flatMap((g) => g.areas.map(([k]) => [k, g.group]))) as Record<SpecialistArea, string>;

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
