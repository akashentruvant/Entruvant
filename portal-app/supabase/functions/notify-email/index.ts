// Sends one short email to each person with notifications they have not seen for ten minutes.
// Run every ten minutes by pg_cron (migration 0016), with the shared secret also used by hubspot-sync.
// The email says only how many things are waiting: never what, never who from (see emails.ts).
// At most one email per person per hour; nobody whose emails are off; only active family, staff and charity users.
// Tasks marked "Tell them by email" (0047) go first, at the next run and outside the hourly limit; tasks not marked
// are never emailed (the database marks them handled as they are written).
import { admin, handler, json, sendEmail, UserError } from '../_shared/http.ts';
import { taskEmail, waitingEmail } from '../_shared/emails.ts';

Deno.serve(handler(async (req) => {
  const secret = Deno.env.get('SYNC_SECRET');
  if (!secret || req.headers.get('x-sync-secret') !== secret) throw new UserError('Not allowed.', 401);
  // Test: send the two versions of this email to one address, touching nothing in the database.
  const body = await req.json().catch(() => ({}));
  if (typeof body.test_to === 'string' && /^[^@\s]+@[^@\s]+$/.test(body.test_to)) {
    const portalUrl = Deno.env.get('PORTAL_URL') ?? 'https://portal.entruvant.com';
    const name = typeof body.test_name === 'string' ? body.test_name : 'Test';
    const one = await sendEmail(body.test_to, waitingEmail({ name, count: 1, portalUrl }));
    const three = await sendEmail(body.test_to, waitingEmail({ name, count: 3, portalUrl }));
    return json({ test: true, one, three });
  }
  const db = admin();
  const now = Date.now();
  const portalUrl = Deno.env.get('PORTAL_URL') ?? 'https://portal.entruvant.com';
  let tasksSent = 0;
  {
    const { data: due, error: e1 } = await db.from('notifications').select('id, user_id').eq('email', 'now').is('emailed_at', null).limit(2000);
    if (e1) throw e1;
    const byUser = new Map<string, number[]>();
    for (const r of due ?? []) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.id]);
    for (const [uid, ids] of byUser) {
      const [{ data: p }, { data: st }] = await Promise.all([
        db.from('profiles').select('name, email, role, status').eq('id', uid).maybeSingle(),
        db.from('notification_settings').select('email, last_email_at').eq('user_id', uid).maybeSingle(),
      ]);
      const off = !p || p.status !== 'active' || !['family', 'advisor'].includes(p.role) || st?.email === false;
      const ok = !off && await sendEmail(p!.email, taskEmail({ name: p!.name, count: ids.length, portalUrl }));
      await db.from('notifications').update({ emailed_at: new Date().toISOString() }).in('id', ids);
      if (ok) { tasksSent++; await db.from('notification_settings').upsert({ user_id: uid, email: st?.email ?? true, last_email_at: new Date().toISOString() }); }
    }
  }
  const { data: rows, error } = await db.from('notifications').select('id, user_id')
    .is('read_at', null).is('emailed_at', null)
    .lt('at', new Date(now - 10 * 60000).toISOString()).gt('at', new Date(now - 2 * 86400000).toISOString())
    .limit(2000);
  if (error) throw error;
  const byUser = new Map<string, number[]>();
  for (const r of rows ?? []) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.id]);
  let sent = 0, skipped = 0;
  for (const [uid, ids] of byUser) {
    const [{ data: p }, { data: st }] = await Promise.all([
      db.from('profiles').select('name, email, role, status').eq('id', uid).maybeSingle(),
      db.from('notification_settings').select('email, last_email_at').eq('user_id', uid).maybeSingle(),
    ]);
    const off = !p || p.status !== 'active' || !['family', 'advisor', 'charity'].includes(p.role) || st?.email === false;
    const recent = st?.last_email_at && now - Date.parse(st.last_email_at) < 60 * 60000;
    if (recent) { skipped++; continue; } // try again next run, after the hour
    let ok = false;
    if (!off) {
      const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null);
      ok = await sendEmail(p!.email, waitingEmail({ name: p!.name, count: count ?? ids.length, portalUrl }));
    }
    // Mark these as handled either way, so nobody is emailed twice about the same thing.
    await db.from('notifications').update({ emailed_at: new Date().toISOString() }).in('id', ids);
    if (ok) {
      sent++;
      await db.from('notification_settings').upsert({ user_id: uid, email: st?.email ?? true, last_email_at: new Date().toISOString() });
    } else skipped++;
  }
  return json({ sent, skipped, tasksSent });
}));
