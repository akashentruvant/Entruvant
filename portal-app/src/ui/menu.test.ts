import { describe, expect, it } from 'vitest';
import { menuFor, NAV } from './Layout';
import type { Role } from '../data/types';

describe('menu', () => {
  for (const role of ['family', 'advisor', 'partner', 'charity'] as Role[]) {
    it(`${role}: every main page is in the menu once, and no group is crowded`, () => {
      const { groups, utility } = menuFor(role, true, true);
      const all = [...groups.flatMap((g) => g.items), ...utility].map(([to]) => to);
      for (const [to] of NAV[role]) expect(all.filter((x) => x === to)).toHaveLength(1);
      expect(new Set(all).size).toBe(all.length);
      for (const g of groups) expect(g.items.length).toBeLessThanOrEqual(7);
    });
  }
  it('Ops-only pages are not shown to the rest of the team', () => {
    const all = menuFor('advisor', false, false).groups.flatMap((g) => g.items).map(([to]) => to);
    for (const to of ['/advisor/hours', '/advisor/admin', '/advisor/build-log', '/advisor/travel', '/advisor/finance', '/advisor/quotes']) expect(all).not.toContain(to);
  });
  it('Sales sees Quotes but not Finance', () => {
    const all = menuFor('advisor', false, false, true).groups.flatMap((g) => g.items).map(([to]) => to);
    expect(all).toContain('/advisor/quotes');
    expect(all).not.toContain('/advisor/finance');
  });
});
