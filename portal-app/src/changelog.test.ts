import { describe, expect, it } from 'vitest';
import { CHANGELOG } from './changelog';

describe('changelog', () => {
  it('has at most one unreleased release, and it is first', () => {
    const next = CHANGELOG.filter((r) => r.date === 'next');
    expect(next.length).toBeLessThanOrEqual(1);
    if (next.length) expect(CHANGELOG[0].date).toBe('next');
  });
  it('dates are real and newest first', () => {
    const dated = CHANGELOG.filter((r) => r.date !== 'next').map((r) => r.date);
    for (const d of dated) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect([...dated].sort().reverse()).toEqual(dated);
  });
  it('every release says something', () => {
    for (const r of CHANGELOG) expect(r.changes.length).toBeGreaterThan(0);
  });
});
