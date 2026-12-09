#!/usr/bin/env node
// Demo partner and charity accounts on live, for showing the portal. Everything is named "TEST ...",
// so the HubSpot sync skips it and Ops can delete the family from the admin console.
// Logins are plus-addresses on the Ops lead's mailbox; each gets a one-time invitation code,
// written to the file given as the first argument (never printed).
//   scripts/with-live-keys.sh node scripts/demo-live.mjs /path/to/codes.txt
import { createClient } from '@supabase/supabase-js';
import { writeFileSync } from 'node:fs';

const out = process.argv[2];
if (!out) { console.error('Usage: demo-live.mjs codes-file'); process.exit(1); }
const db = createClient(process.env.LIVE_SUPABASE_URL, process.env.LIVE_SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const must = (r) => { if (r.error) throw r.error; return r.data; };

const ops = must(await db.from('profiles').select('id, email').eq('role', 'advisor').eq('team_role', 'ops').ilike('name', 'Akash%'));
if (ops.length !== 1) throw new Error(`Expected one Ops profile for Akash, found ${ops.length}.`);
const akash = ops[0];
const [local, domain] = akash.email.split('@');
const plus = (tag) => `${local}+${tag}@${domain}`;

const one = async (table, name) => (must(await db.from(table).select('id').eq('name', name)))[0]?.id
  ?? must(await db.from(table).insert({ name }).select('id').single()).id;
const partnerId = await one('partners', 'TEST Demo Partner');
const charityId = await one('charities', 'TEST Demo Charity');

let fam = must(await db.from('families').select('id').eq('name', 'TEST Hartley family'))[0]?.id;
if (!fam) fam = must(await db.from('families').insert({ name: 'TEST Hartley family', advisor_id: akash.id, giving_advisor_id: akash.id, stage: 'discovery', partner_id: partnerId }).select('id').single()).id;

// Plan, workspace, gift and rota rows live in closed tables (not even the service key): seed them with
// scripts/demo-live.sql through the management API.

const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const lines = [];
for (const [tag, name, role, link] of [['demo-partner', 'Demo Partner', 'partner', { partner_id: partnerId }], ['demo-charity', 'Demo Charity', 'charity', { charity_id: charityId }]]) {
  const email = plus(tag);
  if (must(await db.from('profiles').select('id').eq('email', email)).length) { lines.push(`${role}: ${email} already exists (use Forgot your password).`); continue; }
  const u = await db.auth.admin.createUser({ email, email_confirm: true });
  if (u.error) throw u.error;
  const uid = u.data.user.id;
  const p = await db.from('profiles').insert({ id: uid, email, name, role, status: 'invited', ...link });
  if (p.error) { await db.auth.admin.deleteUser(uid); throw p.error; }
  const raw = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => chars[x % chars.length]).join('');
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  must(await db.from('invitations').insert({ code, user_id: uid }));
  lines.push(`${role}: ${email}  code ${code}`);
}
writeFileSync(out, lines.join('\n') + '\n', { mode: 0o600 });
console.log(`Done: partner, charity and TEST family set up. ${lines.length} login lines written to the codes file.`);
