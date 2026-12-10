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

import { BUILD_LOG } from './buildlog';
describe('build log', () => {
  it('is newest first, dated, with commits and detail on every entry', () => {
    const keys = BUILD_LOG.map((e) => `${e.date} ${e.time}`);
    expect([...keys].sort().reverse()).toEqual(keys);
    for (const e of BUILD_LOG) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.time).toMatch(/^\d{2}:\d{2}$/);
      expect(e.commits.length).toBeGreaterThan(0);
      for (const c of e.commits) expect(c).toMatch(/^[0-9a-f]{7}$/);
      expect(e.detail.length).toBeGreaterThan(0);
    }
  });
});

import { visibleChanges } from './pages/Updates';
describe('what is new, by role', () => {
  it('every role has something to read, and sees only its own lines', () => {
    for (const role of ['family', 'partner', 'charity'] as const) {
      const rs = visibleChanges(role);
      expect(rs.length).toBeGreaterThan(0);
      for (const r of rs) for (const c of r.changes) expect(c.audience).toBe(role);
    }
    const all = visibleChanges('advisor').reduce((k, r) => k + r.changes.length, 0);
    expect(all).toBe(CHANGELOG.reduce((k, r) => k + r.changes.length, 0));
  });
  it('families, partners and charities never see a title that names team work', () => {
    const TEAM = /expense|sales|admin|build log|\bteam\b|hubspot|pipeline|console|desk|staff|hours|per role|invoice/i;
    for (const r of CHANGELOG) for (const aud of ['family', 'partner', 'charity'] as const) {
      if (!r.changes.some((c) => c.audience === aud)) continue;
      const shown = r.titles?.[aud] ?? r.title;
      expect(shown, `${r.date} ${aud}: ${r.title}`).not.toMatch(TEAM);
    }
  });
});

