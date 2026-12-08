import { api } from '../../data';
import type { Family, Message, User } from '../../data/types';

/** The families this advisor looks after, with their members, for the cross-family staff pages. */
export async function myFamiliesWithMembers() {
  const families = await api.myFamilies();
  const members = await Promise.all(families.map((f) => api.familyMembers(f.id)));
  const byFamily = new Map(families.map((f, i) => [f.id, members[i]]));
  return {
    families,
    familyName: (id?: string) => (id ? families.find((f) => f.id === id)?.name ?? '' : ''),
    membersOf: (id?: string) => (id ? byFamily.get(id) ?? [] : []),
  };
}

export type Thread = { key: string; family: Family; privateTo?: User; last: Message; from?: User; waiting: boolean; count: number };

/** Conversations (family-wide or private) per family, newest first. "Waiting" = the last word was the family's. */
export function threads(messages: Message[], families: Family[], membersOf: (id: string) => User[]): Thread[] {
  const map = new Map<string, Message[]>();
  for (const m of messages) {
    const k = `${m.familyId}:${m.privateTo ?? ''}`;
    map.set(k, [...(map.get(k) ?? []), m]);
  }
  const out: Thread[] = [];
  for (const [key, ms] of map) {
    const last = [...ms].sort((a, b) => b.at.localeCompare(a.at))[0];
    const family = families.find((f) => f.id === last.familyId);
    if (!family) continue;
    const people = membersOf(family.id);
    const from = people.find((p) => p.id === last.fromUserId);
    out.push({ key, family, last, from, privateTo: people.find((p) => p.id === last.privateTo), waiting: !!from && from.role === 'family', count: ms.length });
  }
  return out.sort((a, b) => b.last.at.localeCompare(a.last.at));
}

export const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000;
  return d < 1 ? 'today' : d < 2 ? 'yesterday' : `${Math.floor(d)} days ago`;
};
