#!/usr/bin/env node
/**
 * Keeps the guides (src/docs/content.ts) in step with the portal.
 *
 * Each guide page is tied to the screens it links to: the links in its text are matched to routes in
 * src/App.tsx, and those routes to their page files. From those files the words people actually read are
 * collected (text on screen and sentence-like strings; class names, styles and logic are ignored). When
 * those words change, the guide page is stale until someone has read it again.
 *
 *   node scripts/docs-check.mjs                    list stale pages and what changed on screen (exit 1 if any)
 *   node scripts/docs-check.mjs --accept family/tasks team/expenses   mark pages as read again
 *   node scripts/docs-check.mjs --accept-all       mark every page (first run only)
 *
 * release.sh runs it before every release. The record is src/docs/reviewed.json (never shipped to browsers).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = join(root, 'src/docs/reviewed.json');
const { SPACES } = await import(join(root, 'src/docs/content.ts'));

/** Route path -> page file, from App.tsx. */
export function routeFiles(app) {
  const imports = new Map();
  for (const m of app.matchAll(/^import\s+(.+?)\s+from\s+'(\.\/pages\/[^']+)';/gm)) {
    const file = `src/${m[2].slice(2)}.tsx`;
    for (const name of m[1].replace(/[{}]/g, ',').split(',').map((s) => s.trim()).filter(Boolean)) imports.set(name, file);
  }
  const out = new Map(), stack = [];
  for (const line of app.split('\n')) {
    const r = line.match(/<Route\s+(index\s+)?(?:path="([^"]*)"\s*)?element=\{<(\w+)/);
    if (r) {
      const base = stack.length ? stack[stack.length - 1] : '';
      const full = r[1] ? base : r[2]?.startsWith('/') ? r[2] : `${base}/${r[2] ?? ''}`;
      const file = imports.get(r[3]);
      if (file && !out.has(full)) out.set(full, file);
      if (!/\/>\s*$/.test(line)) stack.push(full);
    } else if (/<\/Route>/.test(line)) stack.pop();
  }
  return out;
}

/** The words a person reads in a page file. */
export function copyOf(src) {
  const found = new Set();
  const code = /[;=]|&&|\|\||\?\s|\buse[A-Z]|^[^A-Za-z‘“"(]/;
  for (const m of src.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)) { const t = m[1].replace(/\s+/g, ' ').trim(); if (t.split(' ').length >= 2 && !code.test(t)) found.add(t); }
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.){8,})'|`([^`]{8,})`/g)) {
    const t = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, '…').replace(/\\u2019/g, '’').replace(/\s+/g, ' ').trim();
    if (/^[A-Z‘“(]/.test(t) && / /.test(t) && !/^[A-Z_]+$/.test(t) && !code.test(t)) found.add(t);
  }
  return [...found].sort();
}

const pageId = (s, p) => `${s.id}/${p.slug}`;
const linksIn = (body) => [...body.matchAll(/\[[^\]]*\]\((\/[^)\s#]*)\)/g)].map((m) => m[1].replace(/\/$/, '') || '/');

export function pagesNow() {
  const routes = routeFiles(readFileSync(join(root, 'src/App.tsx'), 'utf8'));
  const res = {};
  for (const s of SPACES) for (const sec of s.sections) for (const p of sec.pages) {
    const extra = p.screens ?? [];
    const files = [...new Set([...linksIn(p.body), ...extra.filter((x) => x.startsWith('/'))].map((l) => routes.get(l)).filter(Boolean)
      .concat(extra.filter((x) => x.startsWith('src/'))))].sort();
    const copy = [...new Set(files.flatMap((f) => copyOf(readFileSync(join(root, f), 'utf8'))))].sort();
    const hash = createHash('sha256').update(files.join('\n')).update('\0').update(copy.join('\n')).digest('hex').slice(0, 16);
    res[pageId(s, p)] = { files, copy, hash };
  }
  return res;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = pagesNow();
  const seen = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
  const args = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  if (args[0] === '--accept' || args[0] === '--accept-all') {
    const ids = args[0] === '--accept-all' ? Object.keys(now) : args.slice(1);
    for (const id of ids) {
      if (!now[id]) { console.error(`docs-check: no guide page ${id}`); process.exit(2); }
      seen[id] = { hash: now[id].hash, reviewed: today, files: now[id].files, copy: now[id].copy };
    }
    for (const id of Object.keys(seen)) if (!now[id]) delete seen[id];
    writeFileSync(MANIFEST, JSON.stringify(Object.fromEntries(Object.entries(seen).sort()), null, 1) + '\n');
    console.log(`docs-check: ${ids.length} page(s) marked as read on ${today}.`);
    process.exit(0);
  }
  const stale = Object.entries(now).filter(([id, n]) => seen[id]?.hash !== n.hash);
  if (!stale.length) { console.log(`docs-check: all ${Object.keys(now).length} guide pages are up to date.`); process.exit(0); }
  console.log(`docs-check: ${stale.length} guide page(s) to read again before release:\n`);
  for (const [id, n] of stale) {
    const was = seen[id];
    console.log(`  ${id}${was ? ` (last read ${was.reviewed})` : ' (new page, never read)'}  screens: ${n.files.join(', ') || 'none linked'}`);
    if (was) {
      const before = new Set(was.copy), after = new Set(n.copy);
      for (const t of n.copy.filter((x) => !before.has(x)).slice(0, 12)) console.log(`      + ${t.slice(0, 140)}`);
      for (const t of was.copy.filter((x) => !after.has(x)).slice(0, 12)) console.log(`      - ${t.slice(0, 140)}`);
      if (JSON.stringify(was.files) !== JSON.stringify(n.files)) console.log(`      screens were: ${was.files.join(', ')}`);
    }
  }
  console.log('\nUpdate src/docs/content.ts where the screens changed, then: node scripts/docs-check.mjs --accept <page> ...');
  process.exit(1);
}
