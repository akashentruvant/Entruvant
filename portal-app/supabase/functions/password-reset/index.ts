// Password reset, in two steps. Called before sign-in, so it trusts nothing but the email
// link. Two-step verification still applies afterwards: a new password alone never gets in.
//   { action: 'request', email }            emails a one-hour, single-use link (if the account exists)
//   { action: 'complete', token, password } sets the new password and signs out every session
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { admin, handler, json, sendEmail, UserError } from '../_shared/http.ts';
import { passwordResetEmail } from '../_shared/emails.ts';

const ONE_PER_SECONDS = 120;

Deno.serve(handler(async (req) => {
  const body = await req.json();
  const db = admin();
  const portal = Deno.env.get('PORTAL_URL') ?? 'https://entruvant-portal.pages.dev';

  if (body.action === 'request') {
    const email = String(body.email ?? '').trim().toLowerCase();
    // Same answer whether or not the account exists, so this cannot be used to find out who is a client.
    const done = json({ ok: true });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return done;

    const { data: last } = await db.from('password_reset_requests').select('last_at').eq('email', email).maybeSingle();
    if (last && Date.now() - new Date(last.last_at).getTime() < ONE_PER_SECONDS * 1000) return done;
    await db.from('password_reset_requests').upsert({ email, last_at: new Date().toISOString() });

    const { data: p } = await db.from('profiles').select('name, status').eq('email', email).maybeSingle();
    if (!p || p.status !== 'active') return done;

    const { data, error } = await db.auth.admin.generateLink({ type: 'recovery', email });
    if (error || !data.properties?.hashed_token) { console.error('generateLink', error); return done; }
    const url = `${portal}/reset?token=${encodeURIComponent(data.properties.hashed_token)}`;
    await sendEmail(email, passwordResetEmail({ name: p.name, url, portalUrl: portal }));
    return done;
  }

  if (body.action === 'complete') {
    const token = String(body.token ?? '');
    const password = String(body.password ?? '');
    if (password.length < 10) throw new UserError('Use at least 10 characters.');

    const c = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
    const { data, error } = await c.auth.verifyOtp({ token_hash: token, type: 'recovery' });
    if (error || !data.user) throw new UserError('This link has expired or has already been used. Ask for a new one.');

    const upd = await db.auth.admin.updateUserById(data.user.id, { password });
    if (upd.error) throw new UserError(upd.error.message.includes('weak') ? 'Choose a stronger password.' : 'Could not set that password. Please try again.');

    // End every session, everywhere, including the one the link just opened.
    await c.auth.signOut({ scope: 'global' });

    const { data: p } = await db.from('profiles').select('id, name, family_id').eq('id', data.user.id).single();
    if (p) await db.from('audit_events').insert({ actor_id: p.id, actor_name: p.name, family_id: p.family_id, action: 'reset_password' });
    return json({ ok: true });
  }

  throw new UserError('Unknown request.');
}));
