#!/usr/bin/env node
// Invites an Entruvant team member (advisor) to the live portal.
//   node scripts/add-staff.mjs someone@entruvant.com "Full Name"
// Prints a one-time code. They open <portal>/invite, enter it and choose their password.
// Needs LIVE_SUPABASE_URL and LIVE_SUPABASE_SERVICE_KEY (scripts/with-live-keys.sh sets them).
import { createClient } from '@supabase/supabase-js';

const [email, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(' ').trim();
if (!email || !name) { console.error('Usage: add-staff.mjs email "Full Name"'); process.exit(1); }
const db = createClient(process.env.LIVE_SUPABASE_URL, process.env.LIVE_SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });

const e = email.trim().toLowerCase();
const { data: existing } = await db.from('profiles').select('id').eq('email', e).maybeSingle();
if (existing) { console.error(`${e} already has an account.`); process.exit(1); }

const { data, error } = await db.auth.admin.createUser({ email: e, email_confirm: true });
if (error) throw error;
const uid = data.user.id;
const p = await db.from('profiles').insert({ id: uid, email: e, name, role: 'advisor', status: 'invited' });
if (p.error) { await db.auth.admin.deleteUser(uid); throw p.error; }
// Everyone on the team gets the daily What's new email (migration 0040).
await db.from('changelog_recipients').upsert({ email: e }, { onConflict: 'email', ignoreDuplicates: true });

const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const raw = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => chars[x % chars.length]).join('');
const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
const inv = await db.from('invitations').insert({ code, user_id: uid });
if (inv.error) throw inv.error;
console.log(`Invited ${name} <${e}> as advisor. Code: ${code}`);
