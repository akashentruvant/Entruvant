// Someone accepts their invitation: checks the one-time code, sets their password,
// activates their account and gives them their stage's tasks. Called before sign-in,
// so it trusts nothing but the code.
import { admin, handler, json, UserError } from '../_shared/http.ts';

Deno.serve(handler(async (req) => {
  const { code, password } = await req.json();
  const c = String(code ?? '').trim().toUpperCase();
  const pw = String(password ?? '');
  if (pw.length < 10) throw new UserError('Use at least 10 characters.');

  const db = admin();
  // Claim the code atomically so it can only ever be used once.
  const claim = await db.from('invitations').update({ accepted_at: new Date().toISOString() })
    .eq('code', c).is('accepted_at', null).select('user_id').maybeSingle();
  if (claim.error) throw claim.error;
  if (!claim.data) throw new UserError('This invitation is not valid or has already been used.');
  const uid = claim.data.user_id;

  const upd = await db.auth.admin.updateUserById(uid, { password: pw });
  if (upd.error) {
    await db.from('invitations').update({ accepted_at: null }).eq('code', c);
    throw new UserError(upd.error.message.includes('weak') ? 'Choose a stronger password.' : 'Could not set that password. Please try again.');
  }

  const { data: p } = await db.from('profiles').update({ status: 'active' }).eq('id', uid).select('email, name, family_id').single();
  if (p?.family_id) {
    await db.rpc('create_stage_tasks', { fid: p.family_id, only_user: uid });
    const { data: fam } = await db.from('families').select('name').eq('id', p.family_id).single();
    await db.from('outbox').insert({ kind: 'member.joined', payload: { family_id: p.family_id, family: fam?.name, name: p.name, email: p.email } });
  }
  return json({ email: p!.email });
}));
