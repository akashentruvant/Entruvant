// The team's daily "What's new" email. Run at 23:55 UTC by pg_cron (migration 0040) with the shared secret.
// Sends every recorded release not yet emailed, as one email, to each address in changelog_recipients.
// No release since the last email: nothing is sent. release.sh records releases (scripts/record-release.py).
import { admin, handler, json, sendEmail, UserError } from '../_shared/http.ts';
import { changelogEmail, type ChangelogRelease } from '../_shared/emails.ts';

Deno.serve(handler(async (req) => {
  const secret = Deno.env.get('SYNC_SECRET');
  if (!secret || req.headers.get('x-sync-secret') !== secret) throw new UserError('Not allowed.', 401);
  const body = await req.json().catch(() => ({}));
  const db = admin();
  const portalUrl = Deno.env.get('PORTAL_URL') ?? 'https://portal.entruvant.com';
  const { data: rows, error } = await db.from('changelog_releases').select('release_date, title, changes, recorded_at')
    .is('emailed_at', null).order('release_date', { ascending: false }).order('recorded_at', { ascending: false }).limit(50);
  if (error) throw error;
  if (!rows?.length) return json({ sent: 0, reason: 'nothing released' });
  const releases: ChangelogRelease[] = rows.map((r) => ({ date: r.release_date, title: r.title, changes: r.changes }));
  const email = changelogEmail({ day: releases[0].date, releases, portalUrl });
  // Test: send to one address and mark nothing, so the real email still goes out.
  if (typeof body.test_to === 'string' && /^[^@\s]+@[^@\s]+$/.test(body.test_to)) {
    return json({ test: true, sent: await sendEmail(body.test_to, email) });
  }
  const { data: to } = await db.from('changelog_recipients').select('email');
  if (!to?.length) return json({ sent: 0, reason: 'no recipients' });
  let sent = 0;
  for (const r of to) if (await sendEmail(r.email, email)) sent++;
  if (sent) await db.from('changelog_releases').update({ emailed_at: new Date().toISOString() }).is('emailed_at', null).in('title', rows.map((r) => r.title));
  return json({ sent, releases: rows.length });
}));
