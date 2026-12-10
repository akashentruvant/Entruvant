#!/usr/bin/env node
// Carries out a deletion request. Shows what would be deleted; add --confirm to do it.
//   scripts/with-live-keys.sh node scripts/delete-member.mjs person@example.com            (one person)
//   scripts/with-live-keys.sh node scripts/delete-member.mjs --family <family id>          (everyone in a family)
//   ... --confirm
//
// Deletes the person's answers, ratings (and their history), Academy work, messages, tasks, task comments and checklist items, uploads and files, and
// their invitation. Keeps the access log (who did what, when), which Entruvant must hold for seven
// years, and keeps the person's row only as "Former member" with no email and no way to sign in.
import { createClient } from '@supabase/supabase-js';

const args = process.argv.slice(2);
const confirm = args.includes('--confirm');
const familyMode = args.includes('--family');
const target = args.find((a) => !a.startsWith('--'));
if (!target) { console.error('Usage: delete-member.mjs <email> | --family <family id> [--confirm]'); process.exit(1); }
const db = createClient(process.env.LIVE_SUPABASE_URL, process.env.LIVE_SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const must = (r) => { if (r.error) throw r.error; return r.data; };

const people = familyMode
  ? must(await db.from('profiles').select('id, name, email, family_id, role').eq('family_id', target))
  : must(await db.from('profiles').select('id, name, email, family_id, role').eq('email', target.toLowerCase()));
if (!people.length) { console.error('Nobody found.'); process.exit(1); }
if (people.some((p) => p.role !== 'family')) { console.error('Only family members can be deleted with this script.'); process.exit(1); }

for (const p of people) {
  const ids = [p.id];
  const docs = must(await db.from('documents').select('id, file_path').eq('author_id', p.id));
  const work = must(await db.from('lesson_progress').select('file_path').eq('user_id', p.id));
  const files = [...docs, ...work].map((x) => x.file_path).filter(Boolean);
  const count = async (t, col) => (await db.from(t).select('*', { count: 'exact', head: true }).in(col, ids)).count;
  console.log(`${p.name} <${p.email}>: ${await count('answers', 'user_id')} answers, ${await count('ratings', 'user_id')} ratings, ` +
    `${docs.length} uploads, ${files.length} files, ${await count('messages', 'from_user_id')} messages written, ${await count('tasks', 'assignee_id')} tasks`);
  if (!confirm) continue;

  if (files.length) must(await db.storage.from('documents').remove(files));
  for (const [t, col] of [['answers', 'user_id'], ['ratings', 'user_id'], ['rating_history', 'user_id'], ['lesson_progress', 'user_id'], ['task_comments', 'author_id'], ['task_items', 'created_by'], ['giving_comments', 'author_id'], ['giving_reviews', 'user_id'], ['dd_requests', 'requested_by'], ['tasks', 'assignee_id'],
    ['messages', 'from_user_id'], ['messages', 'private_to'], ['documents', 'author_id'], ['invitations', 'user_id']]) {
    must(await db.from(t).delete().eq(col, p.id));
  }
  await db.from('password_reset_requests').delete().eq('email', p.email);
  const gone = `deleted-${p.id}@entruvant.invalid`;
  must(await db.from('profiles').update({ name: 'Former member', email: gone, status: 'invited', relation: null }).eq('id', p.id));
  const u = await db.auth.admin.updateUserById(p.id, { email: gone, ban_duration: '876000h', user_metadata: {} });
  if (u.error) throw u.error;
  for (const f of (await db.auth.admin.mfa.listFactors({ userId: p.id })).data?.factors ?? []) await db.auth.admin.mfa.deleteFactor({ id: f.id, userId: p.id });
  console.log('  deleted.');
}

if (familyMode && confirm) {
  for (const t of ['tasks', 'messages', 'documents', 'giving_strategies', 'dd_requests']) must(await db.from(t).delete().eq('family_id', target));
  must(await db.from('families').update({ name: 'Former family' }).eq('id', target));
  must(await db.from('hubspot_links').delete().eq('family_id', target));
  console.log('Family records deleted. Remove the family from HubSpot by hand.');
}
if (!confirm) console.log('\nNothing deleted. Run again with --confirm to delete.');
