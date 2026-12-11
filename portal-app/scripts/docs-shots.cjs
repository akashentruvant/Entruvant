#!/usr/bin/env node
/**
 * Takes the screenshots for the docs (src/docs/content.ts) from the demo data, never from live.
 *
 *   npx vite --port 4210 &                     the preview, which runs on demo data in the browser
 *   node scripts/docs-shots.cjs                every screenshot
 *   node scripts/docs-shots.cjs team/expenses  only these pages
 *
 * Each picture is 1600 px wide (1280 at 1.25), saved as WebP in public/img/docs/. The demo banner and
 * the assistant button are hidden. Run it again whenever a screen changes; docs-check lists which.
 */
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const ROOT = join(__dirname, '..');
const BASE = process.env.DOCS_BASE || 'http://localhost:4210';
const OUT = join(ROOT, 'public/img/docs');
const LOGIN = {
  family: 'margaret@avery.family', ops: 'akash@entruvant.com', advisor: 'bob@entruvant.com', giving: 'lawrence@entruvant.com',
  sales: 'heath@entruvant.com', partner: 'harbour@partners.entruvant.com', charity: 'eastside@charities.entruvant.com',
};
const HIDE = '.demo, .as-fab { display: none !important; } * { caret-color: transparent !important; }';

async function signIn(browser, email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1.25 });
  const p = await ctx.newPage();
  await p.goto(BASE + '/');
  // The sign-in page opens on the portal choice; remembering one opens the form straight away.
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('entruvant-portal', 'family'); });
  await p.goto(BASE + '/');
  await p.fill('input[type=email]', email);
  await p.fill('input[type=password]', 'demo2027');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1200);
  const code = p.locator('input[inputmode=numeric]');
  if (await code.count()) { await code.first().fill('123456'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); }
  return p;
}

(async () => {
  const { SPACES, shotFile } = await import(join(ROOT, 'src/docs/content.ts'));
  const only = process.argv.slice(2);
  const jobs = SPACES.flatMap((s) => s.sections.flatMap((sec) => sec.pages
    .filter((p) => !only.length || only.includes(`${s.id}/${p.slug}`))
    .flatMap((p) => (p.shots ?? []).map((shot) => ({ space: s.id, slug: p.slug, shot })))));
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const pages = {};
  let bad = 0;
  for (const { space, slug, shot } of jobs) {
    const name = `${space}/${slug}#${shot.id}`;
    try {
      const p = pages[shot.as] ??= await signIn(browser, LOGIN[shot.as]);
      await p.goto(BASE + shot.at);
      await p.addStyleTag({ content: HIDE });
      await p.waitForTimeout(1200);
      for (const sel of shot.click ?? []) { await p.locator(sel).first().click({ timeout: 4000 }); await p.waitForTimeout(700); }
      if (shot.scroll) await p.locator(shot.scroll).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 24));
      else await p.evaluate(() => window.scrollTo(0, 0));
      await p.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
      await p.waitForTimeout(400);
      const png = await p.screenshot();
      // Encode as WebP in the browser itself: no image tools needed.
      const webp = await p.evaluate(async (b64) => {
        const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/webp', 0.82).split(',')[1];
      }, png.toString('base64'));
      const file = join(ROOT, 'public', shotFile(space, slug, shot.id));
      writeFileSync(file, Buffer.from(webp, 'base64'));
      console.log(`ok   ${name}  ${Math.round(Buffer.from(webp, 'base64').length / 1024)} KB`);
      // Close anything a click opened, so the next picture starts clean.
      if (shot.click) await p.keyboard.press('Escape');
    } catch (e) {
      bad++;
      console.log(`FAIL ${name}: ${String(e.message).split('\n')[0]}`);
    }
  }
  await browser.close();
  console.log(`${jobs.length - bad} of ${jobs.length} screenshots taken.`);
  process.exit(bad ? 1 : 0);
})();
