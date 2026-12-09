import type { TravelDetails, TravelStatus } from '../data/types';

/** The choices on the travel form, and how each reads back. Must match travel_details_ok (0033). */
export const TRAVEL = {
  cabin: { business: 'Business', first: 'First', premium: 'Premium economy', economy: 'Economy', own: 'I will arrange my own flights' },
  seat: { none: 'No preference', aisle: 'Aisle', window: 'Window' },
  transfer: { car: 'Please send a car', own: 'I will make my own way', unsure: 'Not sure yet' },
  room: { king: 'King bed', twin: 'Twin beds', suite: 'Suite', accessible: 'Accessible room' },
  allergy: { none: 'No allergies', mild: 'Mild', severe: 'Severe', anaphylactic: 'Anaphylactic (carries an adrenaline pen)' },
  access: { none: 'None', step_free: 'Step-free access', wheelchair: 'Wheelchair user', other: 'Something else' },
  dietary: {
    vegetarian: 'Vegetarian', vegan: 'Vegan', pescatarian: 'Pescatarian', halal: 'Halal', kosher: 'Kosher',
    gluten_free: 'Gluten-free', dairy_free: 'Dairy-free', nut_allergy: 'Nut allergy', shellfish_allergy: 'Shellfish allergy', other: 'Other',
  },
} as const;

export const TRAVEL_STATUS: Record<TravelStatus, { family: string; team: string }> = {
  submitted: { family: 'With our team', team: 'New' },
  in_hand: { family: 'Being arranged', team: 'In hand' },
  booked: { family: 'Booked', team: 'Booked' },
  closed: { family: 'Closed', team: 'Closed' },
};

const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** The answers as label and value pairs, leaving out anything not given. */
export function travelSummary(d: TravelDetails): [string, string][] {
  const rows: [string, string | undefined][] = [
    ['From', [d.from_city, d.airport].filter(Boolean).join(' · ')],
    ['Dates', d.arrive && d.depart ? `${fmt(d.arrive)} to ${fmt(d.depart)}` : undefined],
    ['Flying', TRAVEL.cabin[d.cabin] + (d.seat && d.seat !== 'none' ? `, ${TRAVEL.seat[d.seat].toLowerCase()} seat` : '')],
    ['Programmes', d.loyalty],
    ['From the airport', TRAVEL.transfer[d.transfer]],
    ['Room', TRAVEL.room[d.room] + (d.sharing ? `, sharing with ${d.sharing}` : '')],
    ['Food', (d.dietary ?? []).map((x) => TRAVEL.dietary[x]).join(', ') || undefined],
    ['Allergy', d.allergy && d.allergy !== 'none' ? TRAVEL.allergy[d.allergy] : undefined],
    ['For the kitchen', d.dietary_note],
    ['Access', d.access && d.access !== 'none' ? TRAVEL.access[d.access] + (d.access_note ? `: ${d.access_note}` : '') : undefined],
    ['Also', d.note],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}
