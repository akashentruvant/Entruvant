// Emails a team member their invitation to the portal, with a fresh one-time code (any unused older code
// stops working). Only for team accounts that exist and have not been accepted yet: it never creates
// anyone. Called from inside the database with the shared secret (like the scheduled jobs), so no
// person or code ever handles the secret, and the codes go only to the invitee's inbox: the response
// says who was emailed, never the code. The email comes from the Ops lead, who receives the replies.
import { admin, handler, json, sendEmail, UserError } from '../_shared/http.ts';
import { teamInvitationEmail } from '../_shared/emails.ts';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => {
  const s = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4)}`;
};

Deno.serve(handler(async (req) => {
  const secret = Deno.env.get('SYNC_SECRET');
  if (!secret || req.headers.get('x-sync-secret') !== secret) throw new UserError('Not allowed.', 401);
  const { emails } = await req.json();
  if (!Array.isArray(emails) || emails.length === 0 || emails.length > 10) throw new UserError('Give one to ten emails.');

  const db = admin();
  const { data: ops } = await db.from('profiles').select('name, email').eq('role', 'advisor').eq('team_role', 'ops').eq('status', 'active').order('name').limit(1).maybeSingle();
  if (!ops) throw new UserError('No Ops lead to send from.');
  const portalUrl = Deno.env.get('PORTAL_URL') ?? 'https://portal.entruvant.com';

  const out: { email: string; emailed: boolean; reason?: string }[] = [];
  for (const raw of emails) {
    const e = String(raw).trim().toLowerCase();
    const { data: p } = await db.from('profiles').select('id, name, role, status').eq('email', e).maybeSingle();
    if (!p || p.role !== 'advisor') { out.push({ email: e, emailed: false, reason: 'no team account' }); continue; }
    if (p.status !== 'invited') { out.push({ email: e, emailed: false, reason: `account is ${p.status}` }); continue; }
    await db.from('invitations').delete().eq('user_id', p.id).is('accepted_at', null);
    const c = code();
    const inv = await db.from('invitations').insert({ code: c, user_id: p.id });
    if (inv.error) throw inv.error;
    const emailed = await sendEmail(e, teamInvitationEmail({ name: p.name, fromName: ops.name, fromEmail: ops.email, code: c, portalUrl }), { fromName: ops.name, replyTo: ops.email });
    out.push({ email: e, emailed });
  }
  return json({ sent: out });
}));
