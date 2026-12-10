import { describe, expect, it } from 'vitest';
import { ROADMAP } from './roadmap';
import { MORE } from './roadmapMore';

const ids = new Set(ROADMAP.map((i) => i.id));
const DATEISH = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b20\d\d\b|\bQ[1-4]\b|\b[Mm]igration\b|\b0\d{3}\b/;
const PEOPLE = /\b(Akash|Heath|Bob|Lawrence|Claude|TechVision|HubSpot|Supabase)\b/;

describe('roadmap detail', () => {
  it('describes only items on the roadmap, and waits only on real items', () => {
    for (const [id, m] of Object.entries(MORE)) {
      expect(ids.has(id), id).toBe(true);
      for (const n of m.team.needs ?? []) expect(ids.has(n), `${id} needs ${n}`).toBe(true);
    }
  });
  it('gives families and partners no dates, owners or internals', () => {
    for (const [id, m] of Object.entries(MORE)) {
      const item = ROADMAP.find((i) => i.id === id)!;
      for (const [aud, o] of [['family', m.family], ['partner', m.partner]] as const) {
        if (!o) continue;
        expect(item.for.includes(aud), `${id} has ${aud} text but is not for ${aud}`).toBe(true);
        const text = [...o.what, o.why ?? ''].join(' ');
        expect(text, `${id} ${aud}`).not.toMatch(DATEISH);
        expect(text, `${id} ${aud}`).not.toMatch(PEOPLE);
        if (o.open) expect(o.open.startsWith(aud === 'family' ? '/family' : '/partner') || ['/updates', '/security', '/suggest', '/docs'].includes(o.open), `${id} ${aud} link`).toBe(true);
      }
      if (m.team.open) expect(m.team.open.startsWith('/advisor') || ['/security', '/profile', '/updates', '/docs'].includes(m.team.open), `${id} team link`).toBe(true);
    }
  });
  it('has a fuller description for every item', () => {
    for (const i of ROADMAP) expect(MORE[i.id], i.id).toBeTruthy();
  });
});
