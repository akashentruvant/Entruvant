import { describe, expect, it } from 'vitest';
import { ICON, NAV, PRIMARY } from './Layout';

describe('phone bottom bar', () => {
  it('holds at most four places plus More, each with its own icon, for every role', () => {
    for (const role of Object.keys(PRIMARY) as (keyof typeof PRIMARY)[]) {
      expect(PRIMARY[role].length).toBeLessThanOrEqual(4);
      for (const to of PRIMARY[role]) {
        const item = NAV[role].find(([t]) => t === to);
        expect(item, `${role} ${to}`).toBeTruthy();
        expect(ICON[item![1]], `${role} ${item![1]} has an icon`).toBeTruthy();
      }
    }
  });
});
