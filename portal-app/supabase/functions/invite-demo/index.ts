// Emails a demo login (a family member, partner or charity account tied to a TEST record) its invitation,
// with a fresh one-time code; older unused codes stop working. It never creates accounts, and it refuses
// any account that is not linked to a record named "TEST ...", so it cannot reach a real family, partner
// or charity. Started from inside the database with the shared secret, like invite-staff: the response
// says who was emailed, never the code. The email comes from the Ops lead, who receives the replies.
import { admin, handler, json, sendEmail, UserError } from '../_shared/http.ts';
import { demoInvitationEmail } from '../_shared/emails.ts';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => {
  const s = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4)}`;
};
const PORTAL_NAME: Record<string, string> = { family: 'family portal', partner: 'partner portal', charity: 'charity portal' };
const TABLE: Record<string, [string, string]> = { family: ['families', 'family_id'], partner: ['partners', 'partner_id'], charity: ['charities', 'charity_id'] };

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
    const { data: p } = await db.from('profiles').select('id, name, role, status, family_id, partner_id, charity_id').eq('email', e).maybeSingle();
    if (!p || !TABLE[p.role]) { out.push({ email: e, emailed: false, reason: 'no demo account' }); continue; }
    if (p.status !== 'invited') { out.push({ email: e, emailed: false, reason: `account is ${p.status}` }); continue; }
    const [table, col] = TABLE[p.role];
    const { data: org } = await db.from(table).select('name').eq('id', (p as Record<string, string>)[col]).maybeSingle();
    if (!org || !/^TEST /.test(org.name)) { out.push({ email: e, emailed: false, reason: 'not a TEST record' }); continue; }
    await db.from('invitations').delete().eq('user_id', p.id).is('accepted_at', null);
    const c = code();
    const inv = await db.from('invitations').insert({ code: c, user_id: p.id });
    if (inv.error) throw inv.error;
    const emailed = await sendEmail(e, demoInvitationEmail({ name: p.name, portalName: PORTAL_NAME[p.role], fromName: ops.name, fromEmail: ops.email, code: c, portalUrl }),
      { fromName: ops.name, replyTo: ops.email });
    out.push({ email: e, emailed });
  }
  return json({ sent: out });
}));
