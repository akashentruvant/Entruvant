#!/usr/bin/env node
// Demo logins on live for a team member, for showing the portal to prospects: a member of the TEST Hartley
// family, a TEST Demo Partner account and a TEST Demo Charity account, on plus-addresses of their mailbox
// (name+demo-family@, name+demo-partner@, name+demo-charity@). Creates the accounts only, as "invited";
// the invitations are emailed by the invite-demo function, so no code passes through here.
//   scripts/with-live-keys.sh node scripts/demo-logins.mjs heath@entruvant.com "Heath Stone"
import { createClient } from '@supabase/supabase-js';

const [email, name] = process.argv.slice(2);
if (!email || !name || !/^[^@+\s]+@entruvant\.com$/i.test(email)) { console.error('Usage: demo-logins.mjs someone@entruvant.com "Full Name"'); process.exit(1); }
const db = createClient(process.env.LIVE_SUPABASE_URL, process.env.LIVE_SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const must = (r) => { if (r.error) throw r.error; return r.data; };
const idOf = async (table, n) => {
  const rows = must(await db.from(table).select('id').eq('name', n));
  if (rows.length !== 1) throw new Error(`Expected one ${table} row named "${n}", found ${rows.length}. Run scripts/demo-live.mjs first.`);
  return rows[0].id;
};
const family = await idOf('families', 'TEST Hartley family');
const partner = await idOf('partners', 'TEST Demo Partner');
const charity = await idOf('charities', 'TEST Demo Charity');
const [local, domain] = email.toLowerCase().split('@');

for (const [tag, role, link] of [['demo-family', 'family', { family_id: family, relation: 'Demo' }], ['demo-partner', 'partner', { partner_id: partner }], ['demo-charity', 'charity', { charity_id: charity }]]) {
  const e = `${local}+${tag}@${domain}`;
  if (must(await db.from('profiles').select('id').eq('email', e)).length) { console.log(`${role}: ${e} already exists`); continue; }
  const u = await db.auth.admin.createUser({ email: e, email_confirm: true });
  if (u.error) throw u.error;
  const p = await db.from('profiles').insert({ id: u.data.user.id, email: e, name, role, status: 'invited', ...link });
  if (p.error) { await db.auth.admin.deleteUser(u.data.user.id); throw p.error; }
  console.log(`${role}: ${e} created`);
}
