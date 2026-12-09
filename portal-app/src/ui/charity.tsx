import type { CharityGift, DdItemKind, VolunteerSlot } from '../data/types';

export const GIFT_KIND: Record<CharityGift['kind'], string> = { gift: 'Gift', pledge: 'Pledge', recurring: 'Regular gift' };
export const GIFT_STATUS: Record<CharityGift['status'], string> = { pledged: 'Pledged', sent: 'On its way', received: 'Received', thanked: 'Thanked' };
export const DD_KIND: Record<DdItemKind, string> = {
  registration: 'Registration', accounts: 'Accounts', annual_report: 'Annual report', safeguarding: 'Safeguarding policy', governance: 'Governance', other: 'Other',
};
export const DD_STATUS = { provided: 'Waiting for review', reviewed: 'Reviewed', questions: 'Questions from Entruvant' } as const;
export const ANON = 'A family giving through Entruvant';

const t = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const slotWhen = (s: VolunteerSlot) =>
  `${new Date(s.startsAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${t(s.startsAt)} to ${t(s.endsAt)}`;
