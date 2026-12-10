import { describe, expect, it } from 'vitest';
import { SPACES, shotFile, type Space } from './content';
import { links, parse, plain } from './md';
import { menuFor } from '../ui/Layout';
import { changesFor, menuPath, searchDocs, spacesFor, SPACES_FOR } from '../pages/Docs';
import { CHANGELOG } from '../changelog';
import app from '../App.tsx?raw';
import type { Role } from '../data/types';

const FILES = new Set(Object.keys(import.meta.glob(['/src/**/*.{ts,tsx}', '/public/img/docs/*.webp'])).map((f) => f.slice(1)));
const ROLE: Record<Space, Role> = { family: 'family', partner: 'partner', charity: 'charity', team: 'advisor' };
/** Pages reachable without being in the menu. */
const EXTRA: Partial<Record<Space, string[]>> = { family: ['/family/areas', '/family/questions', '/family/proposal'] };

describe('guides', () => {
  it('the team reads every guide; everyone else only their own', () => {
    expect(SPACES_FOR.family).toEqual(['family']);
    expect(SPACES_FOR.partner).toEqual(['partner']);
    expect(SPACES_FOR.charity).toEqual(['charity']);
    expect(spacesFor('advisor').map((s) => s.id).sort()).toEqual(['charity', 'family', 'partner', 'team']);
  });

  for (const s of SPACES) {
    it(`${s.id}: every link opens a page its readers can reach`, () => {
      const { groups, utility } = menuFor(ROLE[s.id], true, true);
      const ok = new Set([...groups.flatMap((g) => g.items), ...utility].map(([to]) => to).concat(EXTRA[s.id] ?? []));
      for (const p of s.sections.flatMap((x) => x.pages)) for (const l of links(p.body)) expect(ok.has(l), `${s.id}/${p.slug} links to ${l}`).toBe(true);
    });

    it(`${s.id}: safe to read in public (the text ships in the app)`, () => {
      for (const p of s.sections.flatMap((x) => x.pages)) {
        const t = `${p.title} ${p.summary} ${p.body} ${(p.shots ?? []).map((x) => `${x.alt} ${x.caption ?? ''}`).join(' ')}`;
        expect(t, p.slug).not.toMatch(/\b(Akash|Heath|Bob|Lawrence|Catherine|Lau|Avery|CEF|Harbour|TechVision|HubSpot|Supabase|Cloudflare|Resend|Anthropic|Claude)\b/);
        expect(t, p.slug).not.toMatch(/\b20\d\d\b|\b(January|February|March|April|June|July|August|September|October|November|December)\b/);
        expect(t, p.slug).not.toMatch(/@|https?:|migration|£|\$|€|\b0\d{3}\b/i);
      }
    });

    it(`${s.id}: pages are well formed`, () => {
      const slugs = s.sections.flatMap((x) => x.pages.map((p) => p.slug));
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const p of s.sections.flatMap((x) => x.pages)) {
        expect(p.summary.length, p.slug).toBeGreaterThan(10);
        const blocks = parse(p.body);
        expect(blocks.length, p.slug).toBeGreaterThan(0);
        // Unclosed markup would show on the page.
        expect(plain(p.body), p.slug).not.toMatch(/\*\*|\]\(/);
      }
    });
  }

  it('search finds a page by any word in it, title matches first', () => {
    const r = searchDocs(spacesFor('family'), 'passkey');
    expect(r[0].page.slug).toBe('signing-in');
    expect(searchDocs(spacesFor('family'), 'expenses')).toHaveLength(0);
    expect(searchDocs(spacesFor('advisor'), 'expenses')[0].page.slug).toBe('expenses');
  });

  it('headings get unique anchors', () => {
    const b = parse('## Same\ntext\n## Same\n- a\n- b\n> note\n> more');
    expect(b.filter((x) => x.t === 'h2').map((x) => (x as { id: string }).id)).toEqual(['same', 'same-2']);
    expect(b.find((x) => x.t === 'note')).toEqual({ t: 'note', text: 'note more' });
  });

  const ids = new Set(SPACES.flatMap((s) => s.sections.flatMap((x) => x.pages.map((p) => `${s.id}/${p.slug}`))));

  it('changes in What’s new point only at guide pages that exist, in their own audience', () => {
    for (const r of CHANGELOG) for (const c of r.changes) for (const d of c.docs ?? []) {
      expect(ids.has(d), `${r.date}: ${d}`).toBe(true);
      expect(d.split('/')[0], `${r.date}: ${d}`).toBe(c.audience);
    }
  });

  it('every family, partner and charity change not yet released says which guide pages it touches', () => {
    for (const r of CHANGELOG.filter((x) => x.date === 'next')) for (const c of r.changes)
      if (c.audience !== 'team') expect(c.docs, `next: ${c.text.slice(0, 60)}`).toBeDefined();
  });

  it('recent changes and menu places come from the changelog and the menu', () => {
    expect(changesFor('family', 'ten-areas').length).toBeGreaterThan(0);
    const tasks = SPACES.find((s) => s.id === 'family')!.sections.flatMap((x) => x.pages).find((p) => p.slug === 'tasks')!;
    expect(menuPath('family', tasks)).toBe('Your journey › Tasks');
  });

  it('screens named by a page exist', () => {
    for (const s of SPACES) for (const p of s.sections.flatMap((x) => x.pages)) for (const x of p.screens ?? []) {
      if (x.startsWith('src/')) expect(FILES.has(x), x).toBe(true);
      else expect(app.includes(`path="${x.split('/').pop()}"`) || app.includes(`path="${x}"`), x).toBe(true);
    }
  });

  it('every screenshot is placed, described and taken', () => {
    for (const s of SPACES) for (const p of s.sections.flatMap((x) => x.pages)) {
      const placed = parse(p.body).filter((b) => b.t === 'shot').map((b) => (b as { id: string }).id);
      const defined = (p.shots ?? []).map((x) => x.id);
      expect(placed.sort(), `${s.id}/${p.slug}`).toEqual([...defined].sort());
      for (const sh of p.shots ?? []) {
        expect(sh.alt.length, `${s.id}/${p.slug}#${sh.id} alt`).toBeGreaterThan(20);
        expect(FILES.has(`public/${shotFile(s.id, p.slug, sh.id)}`), `run node scripts/docs-shots.cjs ${s.id}/${p.slug}`).toBe(true);
      }
    }
  });
});

