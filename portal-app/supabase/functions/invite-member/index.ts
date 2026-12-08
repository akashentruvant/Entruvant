// An advisor invites someone into a family they advise.
// Creates the person's sign-in (with no password yet), their profile and a one-time code,
// records it in the family's activity log and the HubSpot queue, and emails the invitation.
import { admin, asCaller, handler, json, sendEmail, UserError } from '../_shared/http.ts';
import { invitationEmail } from '../_shared/emails.ts';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I
const code = () => {
  const b = crypto.getRandomValues(new Uint8Array(8));
  const s = [...b].map((x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4)}`;
};

Deno.serve(handler(async (req) => {
  const { familyId, name, email, relation } = await req.json();
  const caller = asCaller(req);
  const { data: who } = await caller.auth.getUser();
  if (!who.user) throw new UserError('Please sign in.', 401);

  // The database decides whether this person advises this family.
  const { data: allowed } = await caller.rpc('is_advisor_of', { fid: familyId });
  if (allowed !== true) throw new UserError('You do not have access to this family.', 403);

  const e = String(email ?? '').trim().toLowerCase();
  const n = String(name ?? '').trim();
  if (!n || !EMAIL.test(e)) throw new UserError('Enter a name and a valid email.');

  const db = admin();
  const { data: existing } = await db.from('profiles').select('id').eq('email', e).maybeSingle();
  if (existing) throw new UserError('Someone already has an account with that email.');

  const [{ data: me }, { data: fam }] = await Promise.all([
    db.from('profiles').select('id, name, email').eq('id', who.user.id).single(),
    db.from('families').select('id, name').eq('id', familyId).single(),
  ]);

  const created = await db.auth.admin.createUser({ email: e, email_confirm: true });
  if (created.error || !created.data.user) throw new Error(created.error?.message ?? 'createUser failed');
  const uid = created.data.user.id;

  const p = await db.from('profiles').insert({ id: uid, email: e, name: n, role: 'family', status: 'invited', family_id: familyId, relation: String(relation ?? '').trim() || null });
  if (p.error) { await db.auth.admin.deleteUser(uid); throw p.error; }

  const inv = await db.from('invitations').insert({ code: code(), user_id: uid }).select().single();
  if (inv.error) throw inv.error;

  await db.from('audit_events').insert({ actor_id: me!.id, actor_name: me!.name, family_id: familyId, action: 'invited_member', target: n, target_id: uid });
  await db.from('outbox').insert({ kind: 'member.invited', payload: { family_id: familyId, family: fam!.name, name: n, email: e } });

  const portalUrl = Deno.env.get('PORTAL_URL') ?? 'https://entruvant-portal.pages.dev';
  const emailed = await sendEmail(e, invitationEmail({ name: n, advisorName: me!.name, advisorEmail: me!.email, familyName: fam!.name, code: inv.data.code, portalUrl }),
    { fromName: me!.name, replyTo: me!.email });

  return json({ code: inv.data.code, userId: uid, createdAt: inv.data.created_at, emailed });
}));
