-- The portal's privacy promises, checked against the database's own rules.
-- Mirrors src/data/access.test.ts. Run with scripts/test-db.sh. Stops at the first failure.

create schema t;
create function t.as_user(who text, aal text default 'aal2') returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('aal', aal)::text, false);
   select set_config('request.jwt.claim.sub', case who
     when 'bob' then '00000000-0000-0000-0000-0000000000b0' when 'heath' then '00000000-0000-0000-0000-0000000000b1' when 'lawrence' then '00000000-0000-0000-0000-0000000000b2'
     when 'margaret' then '00000000-0000-0000-0000-0000000000a1' when 'david' then '00000000-0000-0000-0000-0000000000a2'
     when 'grace' then '00000000-0000-0000-0000-0000000000a3' when 'peter' then '00000000-0000-0000-0000-0000000000c1'
     when 'cef' then '00000000-0000-0000-0000-0000000000d1' when 'eastside' then '00000000-0000-0000-0000-0000000000e1'
     else '' end, false) $$;
create function t.eq(label text, actual bigint, expected bigint) returns void language plpgsql as $$
begin
  if actual is distinct from expected then raise exception 'FAIL: % (got %, expected %)', label, actual, expected; end if;
  raise notice 'ok  %', label;
end $$;
create function t.raises(label text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'ok  % (refused: %)', label, sqlerrm; return; end;
  raise exception 'FAIL: % (was allowed)', label;
end $$;
create function t.n(q text) returns bigint language plpgsql as $$
declare c bigint; begin execute 'select count(*) from (' || q || ') x' into c; return c; end $$;
create function t.changed(stmt text) returns bigint language plpgsql as $$
declare c bigint; begin execute stmt; get diagnostics c = row_count; return c; end $$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

set role authenticated;

-- ---------- answers
select t.as_user('david');
select t.eq('member sees own answers and shared ones only', t.n('select * from answers where family_id = ''00000000-0000-0000-0000-00000000f001'''), 3);
select t.eq('member never sees another member''s private answer', t.n('select * from answers where text = ''Private worry'''), 0);
select t.raises('member cannot write an answer as someone else',
  'insert into answers (user_id, family_id, question_id, text) values (''00000000-0000-0000-0000-0000000000a1'', ''00000000-0000-0000-0000-00000000f001'', ''q09'', ''forged'')');
select t.eq('member cannot edit another member''s answer', t.changed('update answers set text = ''x'' where text = ''Shared story'''), 0);
select t.eq('ratings are private to the person', t.n('select * from ratings'), 0);

select t.as_user('bob');
select t.eq('advisor has no direct read of answers (must use the logged function)', t.n('select * from answers'), 0);
select t.eq('advisor reads answers through advisor_answers()', t.n('select * from advisor_answers(''00000000-0000-0000-0000-00000000f001'')'), 3);
select t.eq('advisor never sees an answer kept to "only me"', t.n('select * from advisor_answers(''00000000-0000-0000-0000-00000000f001'') where text = ''David only me'''), 0);
select t.eq('that read is in the audit log', t.n('select * from audit_events where action = ''viewed_answers'''), 2);
select t.eq('advisor sees ratings of their family', t.n('select * from ratings'), 1);
select t.eq('answer counts give numbers only', t.n('select * from answer_counts(''00000000-0000-0000-0000-00000000f001'')'), 2);

select t.as_user('heath');
select t.raises('another advisor cannot read the Lau answers', 'select * from advisor_answers(''00000000-0000-0000-0000-00000000f001'')');
select t.eq('another advisor does not see the Lau family', t.n('select * from families where name = ''The Lau family'''), 0);
select t.eq('another advisor sees their own family', t.n('select * from families'), 1);

select t.as_user('margaret');
select t.eq('family sees advisor actions in its access log', t.n('select * from audit_events where action = ''viewed_answers'''), 2);

-- ---------- other families, partners, charities, invited users
select t.as_user('peter');
select t.eq('one family cannot see another', t.n('select * from families where name = ''The Lau family'''), 0);
select t.eq('one family cannot read another''s messages', t.n('select * from messages'), 0);
select t.eq('one family cannot read another''s documents', t.n('select * from documents'), 0);
select t.eq('one family cannot see another''s members', t.n('select * from profiles where family_id = ''00000000-0000-0000-0000-00000000f001'''), 0);

select t.as_user('cef');
select t.eq('partner reads no answers', t.n('select * from answers'), 0);
select t.raises('no signed-in user can read the HubSpot links', 'select * from hubspot_links');
select t.raises('no signed-in user can create a family from a HubSpot deal', $$select create_family_from_deal('X', auth.uid(), null, '1')$$);
select t.eq('partner reads no families directly', t.n('select * from families'), 0);
select t.eq('partner reads no documents', t.n('select * from documents'), 0);
select t.eq('partner reads no messages', t.n('select * from messages'), 0);
select t.eq('partner reads no audit log', t.n('select * from audit_events'), 0);
select t.eq('partner gets cohort totals', (select registered from cohort_summaries()), 2);
select t.eq('partner sees in-discovery count', (select in_discovery from cohort_summaries()), 1);
select t.eq('partner sees families it introduced (name and stage)', t.n('select * from partner_families()'), 2);
select t.eq('partner sees no courses', t.n('select * from courses'), 0);

select t.as_user('eastside');
select t.eq('charity reads no families', t.n('select * from families'), 0);
select t.eq('charity reads no answers', t.n('select * from answers'), 0);
select t.eq('charity gets no cohort totals', t.n('select * from cohort_summaries()'), 0);

select t.as_user('grace');
select t.eq('invited (not yet accepted) user sees nothing', t.n('select * from families'), 0);

select t.as_user('');
select t.eq('signed-out visitor sees nothing', t.n('select * from profiles'), 0);

-- ---------- documents
select t.as_user('margaret');
select t.eq('drafts stay with the advisor', t.n('select * from documents'), 1);
select t.raises('member cannot publish', 'insert into documents (family_id, title, kind, status, author_id) values (''00000000-0000-0000-0000-00000000f001'', ''x'', ''snapshot'', ''published'', ''00000000-0000-0000-0000-0000000000a1'')');
insert into documents (family_id, title, kind, status, audience, author_id, file_path)
  values ('00000000-0000-0000-0000-00000000f001', 'Margaret private upload', 'submission', 'submitted', 'author', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000f001/margaret.pdf');
select t.eq('members do not see their own actions in the staff access log', t.n('select * from audit_events where action = ''uploaded_document'''), 0);
select t.as_user('david');
select t.eq('private upload hidden from rest of family', t.n('select * from documents where title = ''Margaret private upload'''), 0);
select t.raises('cannot record a view of a document you cannot see',
  'select record_document_view((select id from documents where title = ''Blueprint draft''))');
select t.as_user('bob');
select t.raises('an advisor cannot create a family from a HubSpot deal directly (server only)', $$select create_family_from_deal('X', auth.uid(), null, '2')$$);
select t.eq('advisor sees the private upload', t.n('select * from documents where title = ''Margaret private upload'''), 1);
select t.eq('advisor sees upload in audit log', t.n('select * from audit_events where action = ''uploaded_document'''), 1);
select t.eq('advisor can publish a draft', t.changed('update documents set status = ''published'', published_at = now() where title = ''Blueprint draft'''), 1);
select t.eq('publishing is logged', t.n('select * from audit_events where action = ''published_document'''), 1);
select t.eq('advisor cannot alter a family upload', t.changed('update documents set title = ''x'' where title = ''Margaret private upload'''), 0);

-- ---------- messages
select t.as_user('david');
select t.eq('member reads family thread and own private thread', t.n('select * from messages'), 2);
select t.as_user('margaret');
select t.eq('member cannot read another member''s private thread', t.n('select * from messages where private_to is not null'), 0);
select t.raises('member cannot post into another member''s private thread',
  'insert into messages (family_id, private_to, from_user_id, body) values (''00000000-0000-0000-0000-00000000f001'', ''00000000-0000-0000-0000-0000000000a2'', ''00000000-0000-0000-0000-0000000000a1'', ''hi'')');
select t.raises('cannot post as someone else',
  'insert into messages (family_id, from_user_id, body) values (''00000000-0000-0000-0000-00000000f001'', ''00000000-0000-0000-0000-0000000000b0'', ''hi'')');

-- ---------- tasks and stages
select t.as_user('bob');
select t.eq('an advisor can create a family and read it back (insert ... returning)',
  (select count(*) from (select 1) x where (select t.changed($$insert into families (name, advisor_id) values ('Returning test', '00000000-0000-0000-0000-0000000000b0') returning id$$)) = 1), 1);
select t.as_user('heath');
select t.eq('another advisor does not see that family', t.n($$select * from families where name = 'Returning test'$$), 0);
select t.as_user('bob', 'aal1');
select t.raises('without two-step an advisor cannot create a family', $$insert into families (name, advisor_id) values ('No code', '00000000-0000-0000-0000-0000000000b0') returning id$$);
select t.as_user('bob');
update families set stage = 'cornerstone' where name = 'The Lau family';
select t.eq('stage change creates per-member tasks', t.n('select * from tasks where template_key = ''corn-travel'''), 2);
update families set stage = 'discovery' where name = 'The Lau family';
update families set stage = 'cornerstone' where name = 'The Lau family';
select t.eq('stage tasks are created only once', t.n('select * from tasks where template_key = ''corn-travel'''), 2);
select t.eq('stage change logged', t.n('select * from audit_events where action = ''changed_stage'''), 3);
select t.as_user('heath');
select t.eq('another advisor cannot change the stage', t.changed('update families set stage = ''mantle'' where name = ''The Lau family'''), 0);

select t.as_user('margaret');
insert into tasks (family_id, assignee_id, title, created_by) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Call the lawyer', '00000000-0000-0000-0000-0000000000a1');
select t.raises('member cannot assign tasks to others',
  'insert into tasks (family_id, assignee_id, title, created_by) values (''00000000-0000-0000-0000-00000000f001'', ''00000000-0000-0000-0000-0000000000a2'', ''x'', ''00000000-0000-0000-0000-0000000000a1'')');
select t.eq('member can tick a shared task', t.changed('update tasks set done = true where template_key = ''disc-book'''), 1);
select t.raises('member cannot rewrite an advisor task', 'update tasks set title = ''changed'' where template_key = ''disc-book''');
select t.as_user('david');
select t.eq('member cannot tick someone else''s task', t.changed('update tasks set done = true where title = ''Call the lawyer'''), 0);

-- ---------- B1 task board: status, priority, checklists, comments
select t.as_user('margaret');
select t.eq('member can move a shared task to In progress', t.changed($$update tasks set status = 'doing' where template_key = 'disc-book'$$), 1);
select t.eq('... which un-ticks it', t.n($$select * from tasks where template_key = 'disc-book' and done$$), 0);
select t.eq('moving to Done ticks it', t.changed($$update tasks set status = 'done', position = 5 where template_key = 'disc-book'$$), 1);
select t.eq('... and records when', t.n($$select * from tasks where template_key = 'disc-book' and done and done_at is not null$$), 1);
select t.raises('member cannot change the priority of an advisor''s task', $$update tasks set priority = 'high' where template_key = 'disc-book'$$);
select t.raises('member cannot rewrite the notes of an advisor''s task', $$update tasks set notes = 'x' where template_key = 'disc-book'$$);
select t.eq('member can set priority and notes on their own task', t.changed($$update tasks set priority = 'high', notes = 'Before Friday' where title = 'Call the lawyer'$$), 1);
select t.raises('member cannot add a checklist to an advisor''s task',
  $$insert into task_items (task_id, title) select id, 'x' from tasks where template_key = 'disc-book'$$);
insert into task_items (task_id, title) select id, 'Find the number' from tasks where title = 'Call the lawyer';
select t.as_user('bob');
insert into task_items (task_id, title) select id, 'Pick two dates' from tasks where template_key = 'disc-book';
insert into task_comments (task_id, body) select id, 'Thursday works for us' from tasks where template_key = 'disc-book';
select t.eq('advisor reads both checklist items', t.n('select * from task_items'), 2);
select t.as_user('margaret');
select t.eq('member can tick an advisor''s checklist item on a shared task', t.changed($$update task_items set done = true where title = 'Pick two dates'$$), 1);
select t.raises('... but cannot reword it', $$update task_items set title = 'changed' where title = 'Pick two dates'$$);
select t.raises('a checklist item cannot be moved to another task',
  $$update task_items set task_id = (select id from tasks where title = 'Call the lawyer') where title = 'Pick two dates'$$);
insert into task_comments (task_id, body) select id, 'Thursday morning please' from tasks where template_key = 'disc-book';
select t.raises('member cannot comment as someone else',
  $$insert into task_comments (task_id, author_id, body) select id, '00000000-0000-0000-0000-0000000000a2', 'forged' from tasks where template_key = 'disc-book'$$);
select t.raises('comments cannot be edited', $$update task_comments set body = 'changed'$$);
select t.raises('comments cannot be deleted', $$delete from task_comments$$);
select t.as_user('david');
select t.eq('other family members read the comments', t.n('select * from task_comments'), 2);
select t.eq('... and the checklists', t.n('select * from task_items'), 2);
select t.eq('member cannot move someone else''s task', t.changed($$update tasks set status = 'doing' where title = 'Call the lawyer'$$), 0);
select t.eq('member cannot tick items on someone else''s task', t.changed($$update task_items set done = true where title = 'Find the number'$$), 0);
select t.eq('member cannot delete another person''s checklist item', t.changed($$delete from task_items where title = 'Find the number'$$), 0);
select t.eq('export holds the comments I can see', (select jsonb_array_length(export_my_data() -> 'task_comments'))::bigint, 2);
select t.as_user('peter');
select t.eq('another family reads no checklists', t.n('select * from task_items'), 0);
select t.eq('... and no comments', t.n('select * from task_comments'), 0);
select t.raises('another family cannot comment on this family''s task',
  $$insert into task_comments (task_id, body) values ((select id from tasks where template_key = 'disc-book' limit 1), 'x')$$);
select t.as_user('heath');
select t.eq('another advisor reads no comments', t.n('select * from task_comments'), 0);
select t.as_user('cef');
select t.eq('partners read no comments', t.n('select * from task_comments'), 0);
select t.as_user('bob', 'aal1');
select t.eq('staff without two-step read no comments', t.n('select * from task_comments'), 0);
select t.eq('... and no checklists', t.n('select * from task_items'), 0);


-- ---------- Academy
select t.as_user('peter');
select t.eq('Snapshot family sees only the Snapshot course', t.n('select * from courses'), 1);
select t.as_user('margaret');
select t.eq('Cornerstone family sees courses up to its stage', t.n('select * from courses'), 2);
select t.eq('locked lessons are invisible', t.n('select * from lessons where title = ''Locked lesson'''), 0);
select t.raises('cannot complete a locked lesson',
  'insert into lesson_progress (user_id, family_id, lesson_id) values (''00000000-0000-0000-0000-0000000000a1'', ''00000000-0000-0000-0000-00000000f001'', ''00000000-0000-0000-0000-0000000e0301'')');
select t.as_user('david');
select t.eq('Academy progress is private to the person', t.n('select * from lesson_progress'), 0);
insert into lesson_progress (user_id, family_id, lesson_id, response) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000e0101', 'David reflection');
select t.as_user('bob');
select t.eq('advisor sees all progress in their family', t.n('select * from lesson_progress'), 2);
select t.eq('assignment submission logged', t.n('select * from audit_events where action = ''submitted_assignment'''), 1);

-- ---------- audit and HubSpot queue are append-only
select t.raises('nobody can delete audit history', 'delete from audit_events');
select t.raises('nobody can rewrite audit history', 'update audit_events set actor_name = ''x''');
select t.raises('nobody can forge audit entries',
  'insert into audit_events (actor_id, actor_name, action) values (''00000000-0000-0000-0000-0000000000b0'', ''x'', ''signed_in'')');
select t.eq('stage changes queued for HubSpot', t.n('select * from outbox where kind = ''family.stage_changed'''), 3);
select t.raises('clients cannot write to the HubSpot queue', 'insert into outbox (kind, payload) values (''x'', ''{}'')');
select t.as_user('margaret');
select t.eq('families cannot read the HubSpot queue', t.n('select * from outbox'), 0);

-- ---------- partner introductions
select t.as_user('cef');
insert into introductions (partner_id, family_name, contact_name, contact_email) values ('00000000-0000-0000-0000-00000000aa01', 'Test family', 'Tess', 'tess@example.com');
select t.raises('partner cannot introduce on behalf of another partner',
  'insert into introductions (partner_id, family_name, contact_name, contact_email) values (gen_random_uuid(), ''x'', ''x'', ''x@example.com'')');
select t.as_user('bob');
select t.eq('introduction queued for HubSpot', t.n('select * from outbox where kind = ''introduction.received'''), 1);

-- ---------------------------------------------------------------- file storage
select t.as_user('margaret');
insert into storage.objects (bucket_id, name) values ('documents', '00000000-0000-0000-0000-00000000f001/margaret.pdf');
select t.raises('member cannot upload into another family''s folder',
  'insert into storage.objects (bucket_id, name) values (''documents'', ''00000000-0000-0000-0000-00000000f002/x.pdf'')');
select t.raises('member cannot upload outside a family folder',
  'insert into storage.objects (bucket_id, name) values (''documents'', ''loose.pdf'')');
select t.as_user('bob');
select t.eq('advisor can download a file in a family they advise', t.n('select * from storage.objects where name like ''%margaret.pdf'''), 1);
select t.as_user('david');
select t.eq('a private upload''s file is hidden from the rest of the family', t.n('select * from storage.objects'), 0);
select t.as_user('peter');
select t.eq('another family cannot download it', t.n('select * from storage.objects'), 0);
select t.as_user('heath');
select t.eq('another advisor cannot download it', t.n('select * from storage.objects'), 0);
select t.raises('another advisor cannot upload into the family''s folder',
  'insert into storage.objects (bucket_id, name) values (''documents'', ''00000000-0000-0000-0000-00000000f001/h.pdf'')');
select t.as_user('margaret');
select record_sign_in();
select t.as_user('bob');
select t.eq('sign-ins are logged', t.n('select * from audit_events where action = ''signed_in'''), 1);

-- ---------------------------------------------------------------- two-step verification
select t.as_user('bob', 'aal1');
select t.eq('staff without a verified code see no families', t.n('select * from families'), 0);
select t.raises('... no answers, even through the logged function', 'select * from advisor_answers(''00000000-0000-0000-0000-00000000f001'')');
select t.eq('... no files', t.n('select * from storage.objects'), 0);
select t.eq('... but can read their own profile, to be asked for a code', t.n('select * from profiles'), 1);
select t.raises('... and cannot create a family', 'insert into families (name, advisor_id) values (''X'', ''00000000-0000-0000-0000-0000000000b0'')');
select t.as_user('margaret', 'aal1');
select t.eq('a family member without two-step needs no code', t.n('select * from answers'), 2);
reset role;
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-0000000000a1', 'verified');
set role authenticated;
select t.as_user('margaret', 'aal1');
select t.eq('once switched on, the member sees nothing without a code', t.n('select * from answers'), 0);
select t.eq('... not even their own family', t.n('select * from families'), 0);
select t.eq('... nor messages', t.n('select * from messages'), 0);
select t.as_user('margaret', 'aal2');
select t.eq('with a code, everything is back', t.n('select * from answers'), 2);
select t.as_user('anon-nobody');
select t.raises('nobody can read the reset rate-limit table', 'select * from password_reset_requests');

-- ---------------------------------------------------------------- export and deletion
select t.as_user('david');
select t.eq('export holds my own answers', (select jsonb_array_length(export_my_data() -> 'my_answers'))::bigint, 2);
select t.eq('... only what others chose to share with me', (select jsonb_array_length(export_my_data() -> 'answers_shared_with_me'))::bigint, 1);
select t.eq('... never another member''s private answer', (select count(*) from jsonb_array_elements(export_my_data() -> 'answers_shared_with_me') x where x->>'answer' = 'Private worry'), 0);
select t.eq('... and nothing about another family', (select count(*) from jsonb_array_elements(export_my_data() -> 'family_members') x where x->>'name' = 'Peter Okafor'), 0);
select t.as_user('bob');
select t.eq('exports are in the family''s access log', t.n('select * from audit_events where action = ''exported_data'''), 5);
select t.as_user('david');
insert into deletion_requests (requester_name, family_id, scope, note) values ('David Lau', '00000000-0000-0000-0000-00000000f001', 'me', 'Please delete my answers');
select t.raises('a member cannot file a request in someone else''s name',
  'insert into deletion_requests (requester_name, family_id, scope) values (''Margaret Lau'', ''00000000-0000-0000-0000-00000000f001'', ''me'')');
select t.eq('a member cannot close their own request', t.changed('update deletion_requests set status = ''done'''), 0);
select t.as_user('margaret');
select t.eq('other family members do not see the request', t.n('select * from deletion_requests'), 0);
select t.as_user('heath');
select t.eq('another advisor does not see it', t.n('select * from deletion_requests'), 0);
select t.as_user('bob');
select t.eq('the family''s advisor sees it', t.n('select * from deletion_requests'), 1);
select t.eq('... and can close it', t.changed('update deletion_requests set status = ''done'', closed_at = now()'), 1);
select t.eq('the request is in the access log', t.n('select * from audit_events where action = ''requested_deletion'''), 1);

-- ---------------------------------------------------------------- team roles
select t.as_user('bob');
select t.eq('staff see the whole team', t.n('select * from team()'), 3);
select t.as_user('bob', 'aal1');
select t.raises('... but not before two-step', 'select * from team()');
select t.as_user('margaret');
select t.raises('families cannot list the team', 'select * from team()');
select t.as_user('cef');
select t.raises('partners cannot list the team', 'select * from team()');
select t.as_user('margaret');
select t.eq('a member cannot give themselves a team role', t.changed($$update profiles set team_role = 'ops' where id = auth.uid()$$), 0);

-- ---------------------------------------------------------------- B2 giving
select t.as_user('lawrence');
select t.eq('new families get the Giving lead as their Giving advisor', t.n('select * from families where giving_advisor_id = auth.uid()'), 3);
select t.eq('the Giving advisor sees their families'' names and members', t.n($$select * from profiles where family_id = '00000000-0000-0000-0000-00000000f001'$$), 3);
select t.eq('... but no answers', t.n('select * from answers'), 0);
select t.raises('... not even through the advisor''s function', $$select * from advisor_answers('00000000-0000-0000-0000-00000000f001')$$);
select t.eq('... no messages', t.n('select * from messages'), 0);
select t.eq('... no documents', t.n('select * from documents'), 0);
select t.eq('... no tasks', t.n('select * from tasks'), 0);
select t.eq('... no ratings', t.n('select * from ratings'), 0);
select t.eq('... and cannot change the family''s stage', t.changed($$update families set stage = 'mantle'$$), 0);
insert into giving_strategies (family_id, title, purpose, principles) values ('00000000-0000-0000-0000-00000000f001', 'The Lau Family Giving Strategy', 'We give so that young people are never held back.', 'Together: decided as a family.');
insert into giving_areas (strategy_id, name, percent, position) select id, 'Education access', 60, 1 from giving_strategies;
insert into giving_areas (strategy_id, name, percent, position) select id, 'Hunger and homelessness', 30, 2 from giving_strategies;
select t.raises('a draft whose split is not 100% cannot be shared', $$select share_giving_strategy((select id from giving_strategies))$$);

select t.as_user('margaret');
select t.eq('families do not see drafts', t.n('select * from giving_strategies'), 0);
select t.eq('... nor their focus areas', t.n('select * from giving_areas'), 0);
select t.raises('families cannot share a draft', $$select share_giving_strategy((select id from giving_strategies))$$);
select t.raises('families cannot write a strategy', $$insert into giving_strategies (family_id) values ('00000000-0000-0000-0000-00000000f001')$$);
select t.raises('families cannot comment on a draft', $$insert into giving_comments (strategy_id, body) values ((select id from giving_strategies limit 1), 'x')$$);

select t.as_user('lawrence');
update giving_areas set percent = 40 where name = 'Hunger and homelessness';
select share_giving_strategy((select id from giving_strategies));
select t.eq('a shared strategy cannot be edited', t.changed($$update giving_strategies set purpose = 'changed'$$), 0);
select t.eq('... nor its split', t.changed('update giving_areas set percent = 0'), 0);

select t.as_user('margaret');
select t.eq('families see a shared strategy', t.n('select * from giving_strategies'), 1);
select t.eq('... and its split', t.n('select * from giving_areas'), 2);
insert into giving_reviews (strategy_id, decision) select id, 'changes' from giving_strategies;
insert into giving_comments (strategy_id, body, split) select s.id, 'I suggest more for education.', jsonb_object_agg(a.id, case when a.position = 1 then 70 else 30 end)
  from giving_strategies s join giving_areas a on a.strategy_id = s.id group by s.id;
select t.eq('a member can change their answer', t.changed($$update giving_reviews set decision = 'agreed'$$), 1);
select t.raises('a member cannot answer for someone else',
  $$insert into giving_reviews (strategy_id, user_id, decision) select id, '00000000-0000-0000-0000-0000000000a2', 'agreed' from giving_strategies$$);
select t.raises('giving comments cannot be edited', $$update giving_comments set body = 'x'$$);
select t.as_user('david');
select t.eq('other members see the reviews', t.n('select * from giving_reviews'), 1);
select t.eq('... and the comments, with the suggested split', t.n('select * from giving_comments where split is not null'), 1);
select t.as_user('peter');
select t.eq('another family sees no strategy', t.n('select * from giving_strategies'), 0);
select t.eq('... no areas, reviews or comments', t.n('select 1 from giving_areas union all select 1 from giving_reviews union all select 1 from giving_comments'), 0);
select t.as_user('heath');
select t.eq('another advisor sees no strategy', t.n('select * from giving_strategies'), 0);
select t.as_user('cef');
select t.eq('partners see no strategy', t.n('select * from giving_strategies'), 0);
select t.as_user('bob');
select t.eq('the family''s advisor sees it', t.n('select * from giving_strategies'), 1);
select t.eq('sharing is in the family''s access log', t.n($$select * from audit_events where action = 'shared_giving_strategy'$$), 1);

select t.as_user('lawrence');
select finalise_giving_strategy((select id from giving_strategies));
select new_giving_draft((select id from giving_strategies));
select t.eq('a new draft copies the focus areas', t.n('select * from giving_areas'), 4);
select t.raises('only one draft at a time', $$select new_giving_draft((select id from giving_strategies where version = 1))$$);
select t.as_user('margaret');
select t.eq('the family sees the final strategy, not the new draft', t.n($$select * from giving_strategies where status = 'final'$$), 1);
select t.eq('... and nothing else', t.n('select * from giving_strategies'), 1);
select t.raises('reviews close once a strategy is final', $$update giving_reviews set decision = 'changes'$$);

-- due diligence
select t.as_user('david');
insert into dd_requests (family_id, organisation, areas, share_with) values ('00000000-0000-0000-0000-00000000f001', 'Penang Learning Trust', array['Governance and leadership'], 'me');
insert into dd_requests (family_id, organisation, areas, share_with) values ('00000000-0000-0000-0000-00000000f001', 'Harvest Table', array['Use of funds'], 'family');
select t.raises('a member cannot request for another family', $$insert into dd_requests (family_id, organisation, areas) values ('00000000-0000-0000-0000-00000000f002', 'x', array['a'])$$);
select t.raises('a member cannot write their own findings', $$insert into dd_requests (family_id, organisation, areas, view) values ('00000000-0000-0000-0000-00000000f001', 'x', array['a'], 'Recommended')$$);
select t.as_user('margaret');
select t.eq('the family sees only requests shared with them', t.n('select * from dd_requests'), 1);
select t.eq('... and cannot withdraw someone else''s', t.changed($$update dd_requests set stage = 'withdrawn'$$), 0);
select t.as_user('lawrence');
select t.eq('the Giving advisor sees every request', t.n('select * from dd_requests'), 2);
select t.eq('... and moves them on, with findings', t.changed($$update dd_requests set stage = 'research', due = '2026-12-18',
  findings = '[{"area": "Governance and leadership", "rating": "strong", "note": "Independent board."}]' where organisation = 'Penang Learning Trust'$$), 1);
select t.as_user('bob');
select t.eq('the family''s advisor sees every request', t.n('select * from dd_requests'), 2);
select t.as_user('david');
select t.raises('a requester cannot withdraw once research has started', $$update dd_requests set stage = 'withdrawn' where organisation = 'Penang Learning Trust'$$);
select t.raises('a requester cannot write findings', $$update dd_requests set view = 'Great' where organisation = 'Harvest Table'$$);
select t.raises('a requester cannot move the stage on', $$update dd_requests set stage = 'report_ready' where organisation = 'Harvest Table'$$);
select t.eq('a requester can withdraw before research starts', t.changed($$update dd_requests set stage = 'withdrawn' where organisation = 'Harvest Table'$$), 1);
select t.eq('the requester sees the findings', t.n($$select * from dd_requests where findings <> '[]'$$), 1);
select t.eq('the requester''s download holds both requests', (select jsonb_array_length(export_my_data() -> 'due_diligence'))::bigint, 2);
select t.as_user('peter');
select t.eq('another family sees no requests', t.n('select * from dd_requests'), 0);
select t.as_user('heath');
select t.eq('another advisor sees no requests', t.n('select * from dd_requests'), 0);
select t.as_user('lawrence', 'aal1');
select t.eq('the Giving advisor sees nothing without two-step', t.n('select * from dd_requests'), 0);
select t.as_user('bob');
select t.eq('requests and stage changes are in the access log',
  t.n($$select * from audit_events where action in ('requested_due_diligence', 'updated_due_diligence')$$), 4);
select t.eq('only the family''s advisor can change its Giving advisor', t.changed($$update families set giving_advisor_id = '00000000-0000-0000-0000-0000000000b1' where id = '00000000-0000-0000-0000-00000000f001'$$), 1);
select t.raises('the Giving advisor must be staff', $$update families set giving_advisor_id = '00000000-0000-0000-0000-0000000000a1' where id = '00000000-0000-0000-0000-00000000f001'$$);
select t.as_user('lawrence');
select t.eq('a former Giving advisor loses access', t.n('select * from dd_requests'), 0);

-- team tasks
select t.as_user('bob');
update families set giving_advisor_id = '00000000-0000-0000-0000-0000000000b2' where id = '00000000-0000-0000-0000-00000000f001';
insert into tasks (family_id, title, created_by, visibility, assignee_id) values
 ('00000000-0000-0000-0000-00000000f001', 'Heath: call Margaret about the CEF cohort', '00000000-0000-0000-0000-0000000000b0', 'team', '00000000-0000-0000-0000-0000000000b1'),
 ('00000000-0000-0000-0000-00000000f001', 'Bob: send the Snapshot', '00000000-0000-0000-0000-0000000000b0', 'family', '00000000-0000-0000-0000-0000000000b0'),
 (null, 'Prepare the CEF deck', '00000000-0000-0000-0000-0000000000b0', 'team', '00000000-0000-0000-0000-0000000000b2');
select t.raises('a task with no family must be team-only', $$insert into tasks (title, created_by) values ('x', '00000000-0000-0000-0000-0000000000b0')$$);
select t.raises('a family member cannot hold a team-only task', $$insert into tasks (family_id, title, created_by, visibility, assignee_id) values ('00000000-0000-0000-0000-00000000f001', 'x', '00000000-0000-0000-0000-0000000000b0', 'team', '00000000-0000-0000-0000-0000000000a1')$$);
select t.raises('a task cannot go to another family''s member', $$insert into tasks (family_id, title, created_by, assignee_id) values ('00000000-0000-0000-0000-00000000f001', 'x', '00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-0000000000c1')$$);
select t.raises('staff cannot add tasks to a family they do not advise', $$insert into tasks (family_id, title, created_by) values ('00000000-0000-0000-0000-00000000f002', 'x', '00000000-0000-0000-0000-0000000000b0')$$);
select t.eq('staff can read the team''s names', t.n($$select * from profiles where role = 'advisor'$$), 3);
insert into task_comments (task_id, body) select id, 'Margaret prefers Thursdays' from tasks where title like 'Heath:%';
select t.as_user('margaret');
select t.eq('the family never sees a team-only task about them', t.n($$select * from tasks where visibility = 'team'$$), 0);
select t.eq('... or its comments', t.n($$select * from task_comments where body = 'Margaret prefers Thursdays'$$), 0);
select t.eq('... but sees a task given to their advisor', t.n($$select * from tasks where title = 'Bob: send the Snapshot'$$), 1);
select t.eq('... and cannot make it team-only', t.changed($$update tasks set visibility = 'team' where title = 'Bob: send the Snapshot'$$), 0);
select t.eq('the family''s download has no team task', (select count(*) from jsonb_array_elements(export_my_data() -> 'tasks') x where x ->> 'title' like 'Heath:%'), 0);
select t.raises('a family cannot make a team-only task', $$insert into tasks (family_id, title, created_by, visibility) values ('00000000-0000-0000-0000-00000000f001', 'x', '00000000-0000-0000-0000-0000000000a1', 'team')$$);
select t.eq('families cannot read the team''s names beyond their advisor', t.n($$select * from profiles where role = 'advisor'$$), 2);
select t.as_user('heath');
select t.eq('the assignee sees their task about a family they do not advise', t.n($$select * from tasks where title like 'Heath:%'$$), 1);
select t.eq('... and its comments', t.n($$select * from task_comments where body = 'Margaret prefers Thursdays'$$), 1);
select t.eq('... and the family''s name', t.n($$select * from families where id = '00000000-0000-0000-0000-00000000f001'$$), 1);
select t.eq('... but none of the family''s other tasks', t.n($$select * from tasks where family_id = '00000000-0000-0000-0000-00000000f001' and title not like 'Heath:%'$$), 0);
select t.eq('... nor its answers or messages', t.n($$select 1 from answers where family_id = '00000000-0000-0000-0000-00000000f001' union all select 1 from messages where family_id = '00000000-0000-0000-0000-00000000f001'$$), 0);
select t.eq('... and can tick it done', t.changed($$update tasks set status = 'done' where title like 'Heath:%'$$), 1);
select t.eq('every staff member sees team tasks with no family', t.n('select * from tasks where family_id is null'), 1);
select t.as_user('lawrence');
select t.eq('... including Lawrence', t.n('select * from tasks where family_id is null'), 1);
insert into task_comments (task_id, body) select id, 'Draft by Friday' from tasks where family_id is null;
select t.as_user('peter');
select t.eq('families never see team tasks with no family', t.n('select * from tasks where family_id is null'), 0);
select t.as_user('cef');
select t.eq('partners see no tasks', t.n('select * from tasks'), 0);
select t.as_user('heath', 'aal1');
select t.eq('no team tasks without two-step', t.n('select * from tasks'), 0);

-- tasks follow the family's stage
reset role;
update families set stage = 'discovery' where id = '00000000-0000-0000-0000-00000000f001';
set role authenticated;
select t.as_user('bob');
insert into tasks (family_id, title, created_by, stage) values
 ('00000000-0000-0000-0000-00000000f001', 'Pack for the Cornerstone weekend', '00000000-0000-0000-0000-0000000000b0', 'cornerstone'),
 ('00000000-0000-0000-0000-00000000f001', 'Read your Snapshot again', '00000000-0000-0000-0000-0000000000b0', 'snapshot');
select t.eq('the advisor prepares a later stage''s task', t.n($$select * from tasks where stage = 'cornerstone' and title like 'Pack%'$$), 1);
insert into task_comments (task_id, body) select id, 'Bring boots' from tasks where title like 'Pack%';
select t.as_user('margaret');
select t.eq('the family does not see a later stage''s task', t.n($$select * from tasks where title like 'Pack%'$$), 0);
select t.eq('... or its comments', t.n($$select * from task_comments where body = 'Bring boots'$$), 0);
select t.eq('... but sees an earlier stage''s task', t.n($$select * from tasks where title = 'Read your Snapshot again'$$), 1);
select t.eq('... and cannot tick a later stage''s task', t.changed($$update tasks set status = 'done' where title like 'Pack%'$$), 0);
select t.raises('... nor add one for a later stage', $$insert into tasks (family_id, title, created_by, assignee_id, stage) values ('00000000-0000-0000-0000-00000000f001', 'x', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'mantle')$$);
select t.eq('... nor download it', (select count(*) from jsonb_array_elements(export_my_data() -> 'tasks') x where x ->> 'title' like 'Pack%'), 0);
reset role;
update families set stage = 'cornerstone' where id = '00000000-0000-0000-0000-00000000f001';
set role authenticated;
select t.as_user('margaret');
select t.eq('once the family reaches the stage, they see it', t.n($$select * from tasks where title like 'Pack%'$$), 1);
reset role;
update families set stage = 'discovery' where id = '00000000-0000-0000-0000-00000000f001';

-- family usage
set role authenticated;
select t.as_user('margaret');
select log_usage('sign_in'); select log_usage('tasks'); select log_usage('tasks'); select log_usage('giving');
select t.eq('a family member''s sign-in and sections are recorded', t.n($$select * from usage_events where user_id = auth.uid()$$), 3);
select t.eq('... the same section twice in ten minutes counts once', t.n($$select * from usage_events where user_id = auth.uid() and area = 'tasks'$$), 1);
select log_usage('anything-else');
select t.eq('... only known sections are accepted', t.n($$select * from usage_events where area not in ('sign_in','tasks','giving')$$), 0);
select t.raises('... nobody can write rows directly', $$insert into usage_events (user_id, family_id, area) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000f001', 'home')$$);
select t.raises('... nor change them', $$update usage_events set area = 'home'$$);
select t.raises('... nor delete them', $$delete from usage_events$$);
select t.eq('... and it is in her download', jsonb_array_length(export_my_data() -> 'my_portal_use'), 3);
select t.as_user('david');
select t.eq('another member of the same family does not see Margaret''s activity', t.n('select * from usage_events'), 0);
select t.as_user('bob');
select t.eq('the family''s advisor sees it', t.n($$select * from usage_events where family_id = '00000000-0000-0000-0000-00000000f001'$$), 3);
select log_usage('home');
select t.eq('... and staff are not tracked', t.n($$select * from usage_events where user_id = auth.uid()$$), 0);
select t.as_user('bob', 'aal1');
select t.eq('... not without two-step', t.n('select * from usage_events'), 0);
select t.as_user('heath');
select t.eq('another family''s advisor does not see it', t.n('select * from usage_events'), 0);
select t.as_user('peter');
select t.eq('another family does not see it', t.n('select * from usage_events'), 0);
select t.as_user('cef');
select t.eq('partners do not see it', t.n('select * from usage_events'), 0);

-- notifications (B6)
reset role;
delete from notifications;
set role authenticated;
select t.as_user('bob');
insert into tasks (family_id, assignee_id, title, created_by) values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Bring the family photos', auth.uid());
insert into tasks (family_id, assignee_id, title, created_by, template_key) values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Automatic stage task', auth.uid(), 'test-auto');
select t.eq('the giver of a task is not notified', t.n('select * from notifications'), 0);
select t.as_user('margaret');
select t.eq('a task given to you notifies you', t.n($$select * from notifications where kind = 'task' and title like 'Bob Embury gave you a task: Bring%' and link = '/family/tasks'$$), 1);
select t.eq('... automatic stage tasks do not', t.n($$select * from notifications where title like '%Automatic%'$$), 0);
insert into messages (family_id, from_user_id, body) values ('00000000-0000-0000-0000-00000000f001', auth.uid(), 'Secret family words');
insert into messages (family_id, from_user_id, body, private_to) values ('00000000-0000-0000-0000-00000000f001', auth.uid(), 'Private words', auth.uid());
select t.eq('your own messages do not notify you', t.n($$select * from notifications where kind = 'message'$$), 0);
select t.as_user('david');
select t.eq('a family-thread message notifies the other members', t.n($$select * from notifications where kind = 'message'$$), 1);
select t.eq('... never with the message text', t.n($$select * from notifications where title like '%Secret%' or title like '%Private words%'$$), 0);
select t.eq('... a private thread notifies only that member and the advisor', t.n($$select * from notifications where title like 'New private%'$$), 0);
select t.eq('... and you never see someone else''s notifications', t.n($$select * from notifications where user_id <> auth.uid()$$), 0);
insert into task_comments (task_id, body) select id, 'Found them' from tasks where title = 'Bring the family photos';
select t.as_user('bob');
select t.eq('the advisor is notified of both threads', t.n($$select * from notifications where kind = 'message' and link = '/advisor/families/00000000-0000-0000-0000-00000000f001?tab=messages'$$), 2);
select t.eq('a comment notifies the task''s creator', t.n($$select * from notifications where kind = 'comment' and title = 'David Lau commented on: Bring the family photos'$$), 1);
select t.as_user('margaret');
select t.eq('... and its assignee', t.n($$select * from notifications where kind = 'comment'$$), 1);
select t.raises('nobody writes notifications directly', $$insert into notifications (user_id, kind, title, link) values (auth.uid(), 'task', 'forged', '/')$$);
select t.raises('... nor changes them', $$update notifications set title = 'x'$$);
select t.raises('... nor deletes them', $$delete from notifications$$);
select t.raises('... nor calls the internal notify()', $$select notify('00000000-0000-0000-0000-0000000000a2', null, 'task', 'forged', null, '/', '/')$$);
select mark_notifications_read();
select t.eq('marking all read clears your bell', t.n($$select * from notifications where read_at is null$$), 0);
select t.as_user('david');
select t.eq('... and only yours', t.n($$select * from notifications where read_at is null$$), 1);
select mark_notifications_read(array(select id from notifications where kind = 'message'));
select t.eq('marking one read leaves the rest', t.n($$select * from notifications where read_at is null$$), 0);
select set_email_alerts(false);
select t.eq('you can switch notification emails off', t.n($$select * from notification_settings where email = false$$), 1);
select t.eq('... and it is in your download', (export_my_notifications() ->> 'email_alerts')::boolean::int, 0);
select t.as_user('bob', 'aal1');
select t.eq('notifications need two-step', t.n('select * from notifications'), 0);
select mark_notifications_read();
select t.as_user('bob');
select t.eq('... and cannot be marked read without it', t.n($$select * from notifications where read_at is null$$), 3);
select t.as_user('heath');
select t.eq('another family''s advisor is not notified', t.n('select * from notifications'), 0);
select t.as_user('peter');
select t.eq('another family is not notified', t.n('select * from notifications'), 0);
reset role;
select t.eq('invited members are not notified until they join', t.n($$select * from notifications where user_id = '00000000-0000-0000-0000-0000000000a3'$$), 0);
set role authenticated;
select t.as_user('bob');
insert into documents (family_id, title, kind, status, author_id) values ('00000000-0000-0000-0000-00000000f001', 'Your Discovery Report', 'discovery', 'draft', auth.uid());
select t.as_user('david');
select t.eq('a draft document does not notify the family', t.n($$select * from notifications where kind = 'document'$$), 0);
select t.as_user('bob');
update documents set status = 'published', published_at = now() where title = 'Your Discovery Report';
select t.as_user('david');
select t.eq('publishing it does', t.n($$select * from notifications where kind = 'document' and title = 'Bob Embury published a document: Your Discovery Report'$$), 1);
-- admin console (B8)
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b3');
insert into profiles (id, email, name, role, status, team_role) values ('00000000-0000-0000-0000-0000000000b3', 'akash@entruvant.com', 'Akash Thakrar', 'advisor', 'active', 'ops');
insert into families (id, name, advisor_id) values ('00000000-0000-0000-0000-00000000f0e1', 'TEST Ivers family', '00000000-0000-0000-0000-0000000000b0');
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e9');
insert into profiles (id, email, name, role, status, family_id) values ('00000000-0000-0000-0000-0000000000e9', 'ivy@test.family', 'Ivy Ivers', 'family', 'active', '00000000-0000-0000-0000-00000000f0e1');
insert into messages (family_id, from_user_id, body) values ('00000000-0000-0000-0000-00000000f0e1', '00000000-0000-0000-0000-0000000000e9', 'hello');
insert into tasks (family_id, title, created_by, assignee_id) values ('00000000-0000-0000-0000-00000000f0e1', 'Test task', '00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-0000000000e9');
insert into answers (user_id, family_id, question_id, text) values ('00000000-0000-0000-0000-0000000000e9', '00000000-0000-0000-0000-00000000f0e1', 'q01', 'test answer');
create function t.as_akash(aal text default 'aal2') returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('aal', aal)::text, false), set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', false) $$;
grant execute on function t.as_akash(text) to authenticated;
create table t.expect as select (select count(*) from families) f, (select count(*) from profiles) p;
grant select on t.expect to authenticated;
set role authenticated;
select t.as_user('bob');
select t.raises('an advisor who is not Ops cannot open the admin console', 'select * from admin_families()');
select t.raises('... nor switch accounts off', $$select admin_set_account('00000000-0000-0000-0000-0000000000a2', false)$$);
select t.as_user('margaret');
select t.raises('a family member cannot either', 'select * from admin_people()');
select t.as_akash('aal1');
select t.raises('Ops without two-step cannot', 'select * from admin_families()');
select t.as_akash();
select t.eq('Ops sees every family', t.n('select * from admin_families()'), (select f from t.expect));
select t.eq('... and which are test families', t.n('select * from admin_families() where is_test'), 1);
select t.eq('... but still no answers', t.n('select * from answers'), 0);
select t.eq('Ops sees every account', t.n('select * from admin_people()'), (select p from t.expect));
select admin_set_advisor('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000b0');
select t.eq('Ops can move a family to another advisor', t.n($$select * from admin_families() where name = 'The Okafor family' and advisor_name = 'Bob Embury'$$), 1);
select t.raises('... only to a member of the team', $$select admin_set_advisor('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000a1')$$);
select admin_set_advisor('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000b1');
select admin_set_stage('00000000-0000-0000-0000-00000000f002', 'discovery');
select t.eq('Ops can change a family''s stage', t.n($$select * from admin_families() where name = 'The Okafor family' and stage = 'discovery'$$), 1);
select admin_set_stage('00000000-0000-0000-0000-00000000f002', 'snapshot');
select admin_set_account('00000000-0000-0000-0000-0000000000a2', false);
select t.as_user('david');
select t.eq('a switched-off member loses access at once', t.n('select * from families') + t.n('select * from messages') + t.n('select * from tasks'), 0);
reset role;
select t.raises('... and an old invitation cannot switch them back on', $$update profiles set status = 'active' where id = '00000000-0000-0000-0000-0000000000a2'$$);
set role authenticated;
select t.as_akash();
select t.raises('Ops cannot switch off their own account', $$select admin_set_account('00000000-0000-0000-0000-0000000000b3', false)$$);
select admin_set_account('00000000-0000-0000-0000-0000000000a2', true);
select t.as_user('david');
select t.eq('switched back on, access returns', t.n('select * from families'), 1);
select t.as_akash();
select admin_save_org('charity', null, 'Hope Trust');
select t.eq('Ops can add a charity', t.n($$select * from admin_orgs() where name = 'Hope Trust'$$), 1);
select t.raises('a real family cannot be deleted from the console', $$select admin_delete_test_family('00000000-0000-0000-0000-00000000f001')$$);
select admin_delete_test_family('00000000-0000-0000-0000-00000000f0e1');
select t.eq('a TEST family is deleted with everything in it', t.n('select * from admin_families() where is_test') + t.n($$select * from admin_people() where email = 'ivy@test.family'$$), 0);
reset role;
select t.eq('... including its sign-in', (select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000e9'), 0);
select t.raises('nobody can write the admin log directly', $$set role authenticated; insert into admin_log (action, target) values ('x', 'y')$$);
reset role;
set role authenticated;
select t.as_user('bob');
select t.raises('... or read it', 'select * from admin_log');
select t.as_akash();
select t.eq('every admin action is in the log', t.n($$select * from admin_audit() where source = 'admin'$$), 8);

-- community (D3)
reset role;
delete from notifications;
set role authenticated;
select t.as_user('margaret');
select t.raises('the community is closed to families until Ops opens it', $$select community_post('Hello', 'First post', 'general', 'community', false)$$);
select t.eq('... and shows them nothing', t.n('select * from community_feed()'), 0);
select t.as_user('bob');
select community_post('Welcome', 'Welcome to the Entruvant community.', 'general', 'community', false);
select t.eq('staff can prepare it while closed; their posts go straight up', t.n($$select * from community_feed() where status = 'approved' and author = 'Bob Embury, Entruvant'$$), 1);
select t.raises('only Ops can open it', 'select admin_set_community_open(true)');
select t.as_akash();
select admin_set_community_open(true);
select t.as_user('margaret');
select t.eq('once open, families see approved posts', t.n('select * from community_feed()'), 1);
select community_post('Passing on the business', 'How did you prepare your children?', 'business', 'community', true);
select t.eq('a family post is held until approved; the author sees it waiting', t.n($$select * from community_feed() where status = 'held' and mine$$), 1);
select community_post('Sunday lunch', 'Who is coming?', 'family', 'family', false);
select t.eq('a family-only post is not held', t.n($$select * from community_feed() where audience = 'family' and status = 'approved'$$), 1);
select t.as_user('peter');
select t.eq('another family does not see a held post', t.n($$select * from community_feed() where title = 'Passing on the business'$$), 0);
select t.eq('... nor another family''s family-only post', t.n($$select * from community_feed() where title = 'Sunday lunch'$$), 0);
select t.raises('nobody reads the tables directly', 'select * from community_posts');
select t.raises('... nor writes them', $$insert into community_posts (author_id, topic, audience, title, body, status) values (auth.uid(), 'general', 'community', 'x', 'y', 'approved')$$);
select t.as_user('david');
select t.eq('the same family sees its family-only post', t.n($$select * from community_feed() where title = 'Sunday lunch'$$), 1);
select t.as_user('heath');
select t.eq('staff are told a post is waiting', t.n($$select * from notifications where kind = 'community' and link = '/advisor/community'$$), 1);
select t.eq('staff see the queue', t.n('select * from community_queue()'), 1);
select t.eq('... with who really wrote an anonymous post', t.n($$select * from community_queue() where author = 'Margaret Lau (posted anonymously)' and family_name = 'The Lau family'$$), 1);
select t.eq('... but not another family''s family-only post', t.n($$select * from community_feed() where title = 'Sunday lunch'$$), 0);
select t.as_user('peter');
select t.raises('families cannot approve', $$select community_moderate('post', (select id from community_feed() limit 1), 'approved')$$);
select t.as_user('heath');
select community_moderate('post', (select id from community_queue() where title = 'Passing on the business'), 'approved');
select t.as_user('peter');
select t.eq('approved, other families see it', t.n($$select * from community_feed() where title = 'Passing on the business'$$), 1);
select t.eq('... anonymously', t.n($$select * from community_feed() where title = 'Passing on the business' and author = 'A member of the community' and family_name is null$$), 1);
select community_reply((select id from community_feed() where title = 'Passing on the business'), 'We started with a family meeting.', false);
select t.eq('a reply is held too; its author sees it', t.n($$select * from community_replies_of((select id from community_feed() where title = 'Passing on the business')) where status = 'held'$$), 1);
select t.as_user('margaret');
select t.eq('... and others do not, yet', t.n($$select * from community_replies_of((select id from community_feed() where title = 'Passing on the business'))$$), 0);
select t.eq('the author was told it is visible', t.n($$select * from notifications where kind = 'community' and title like 'Your post is now visible%'$$), 1);
select t.as_user('bob');
select community_moderate('reply', (select id from community_queue() where kind = 'reply'), 'approved');
select t.as_user('margaret');
select t.eq('approved reply is shown, with the writer''s name', t.n($$select * from community_replies_of((select id from community_feed() where title = 'Passing on the business')) where author = 'Peter Okafor'$$), 1);
select t.eq('the post''s author is told about the reply', t.n($$select * from notifications where title like 'New reply to your post%'$$), 1);
select t.as_user('peter');
select community_report('post', (select id from community_feed() where title = 'Passing on the business'), 'Mentions a real company');
select t.as_user('david');
select t.eq('a reported post is held again at once', t.n($$select * from community_feed() where title = 'Passing on the business'$$), 0);
select t.as_user('margaret');
select community_withdraw('post', (select id from community_feed() where title = 'Sunday lunch'));
select t.eq('authors can take down their own post', t.n($$select * from community_feed() where title = 'Sunday lunch'$$), 0);
select t.raises('... but not someone else''s', $$select community_withdraw('post', (select id from community_feed() where title = 'Welcome'))$$);
select t.eq('your posts are in your download', jsonb_array_length(export_my_community() -> 'posts'), 2);
select t.as_user('cef');
select t.eq('partners are not in the community', t.n('select * from community_feed()'), 0);
select t.as_user('margaret', 'aal1');
select t.eq('... nor anyone without two-step', t.n('select * from community_feed()'), 0);
select t.as_akash();
select admin_set_community_open(false);
select t.as_user('margaret');
select t.eq('closing it hides everything from families again', t.n('select * from community_feed()'), 0);

-- ---------- Roadmap votes (0019)
select t.as_user('margaret');
select roadmap_vote('B6', true, 'We would use this every week');
select roadmap_vote('D3', true);
select t.as_user('david');
select roadmap_vote('B6', true);
select t.eq('a family sees its own votes', t.n('select * from my_roadmap_votes()'), 3);
select t.eq('... and which are mine', t.n('select * from my_roadmap_votes() where mine'), 1);
select t.as_user('peter');
select roadmap_vote('B6', true);
select t.eq('another family sees none of the Laus'' votes', t.n('select * from my_roadmap_votes()'), 1);
select t.raises('nobody reads the votes table directly', 'select * from roadmap_votes');
select t.raises('item ids must look like roadmap ids', $$select roadmap_vote('<script>', true)$$);
select t.as_user('margaret');
select roadmap_vote('B6', true, 'Changed my mind on the wording');
select t.eq('voting again changes the note, not the count', t.n($$select * from my_roadmap_votes() where item_id = 'B6'$$), 2);
select roadmap_vote('D3', false);
select t.eq('taking a vote back removes it', t.n($$select * from my_roadmap_votes() where item_id = 'D3'$$), 0);
select t.eq('my votes are in my download', jsonb_array_length(export_my_roadmap_votes()), 1);
select t.as_user('margaret', 'aal1');
select t.raises('no voting without two-step', $$select roadmap_vote('B7', true)$$);
select t.eq('... nor reading', t.n('select * from my_roadmap_votes()'), 0);
select t.as_user('cef');
select t.raises('partners cannot vote', $$select roadmap_vote('B7', true)$$);
select t.eq('... nor see family votes', t.n('select * from roadmap_vote_list()'), 0);
select t.as_user('bob');
select t.raises('the team cannot vote for families', $$select roadmap_vote('B7', true)$$);
select t.eq('the team sees every vote', t.n('select * from roadmap_vote_list()'), 3);
select t.eq('... from both families', t.n('select distinct family_id from roadmap_vote_list()'), 2);
select t.eq('... with the reasons', t.n('select * from roadmap_vote_list() where note is not null'), 1);

-- ---------- Due-date alerts and comment reach (0020)
reset role;
insert into tasks (family_id, assignee_id, title, due, created_by, visibility) values
 ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a2', 'Due soon for David', '2030-01-11', '00000000-0000-0000-0000-0000000000b0', 'family'),
 ('00000000-0000-0000-0000-00000000f001', null, 'Due soon for the whole family', '2030-01-11', '00000000-0000-0000-0000-0000000000b0', 'family'),
 ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Overdue for Margaret', '2030-01-09', '00000000-0000-0000-0000-0000000000b0', 'family'),
 ('00000000-0000-0000-0000-00000000f001', null, 'Team-only, due soon', '2030-01-11', '00000000-0000-0000-0000-0000000000b1', 'team'),
 ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a2', 'Set by Heath for David', null, '00000000-0000-0000-0000-0000000000b1', 'family');
insert into tasks (family_id, assignee_id, title, due, created_by, done) values
 ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a2', 'Already done', '2030-01-11', '00000000-0000-0000-0000-0000000000b0', true);
create temp table due_run as select run_due_alerts('2030-01-10') as n;
grant select on due_run to authenticated;
set role authenticated;
select t.eq('due alerts: David, the whole family (2), Margaret and the advisor who set the overdue one', (select n from due_run), 5);
reset role;
select t.eq('each alert goes once', run_due_alerts('2030-01-10'), 0);
update tasks set due = '2030-01-12' where title = 'Due soon for David';
select t.eq('a new due date allows a fresh alert', run_due_alerts('2030-01-11'), 1);
set role authenticated;
select t.as_user('margaret');
select t.eq('a family member hears of whole-family and own tasks', t.n($$select * from notifications where kind = 'due'$$), 2);
select t.eq('... worded as due tomorrow or overdue', t.n($$select * from notifications where kind = 'due' and (title like 'Due tomorrow: %' or title like 'Overdue since yesterday: %')$$), 2);
select t.eq('... never about team-only tasks or finished ones', t.n($$select * from notifications where title like '%Team-only%' or title like '%Already done%'$$), 0);
select t.as_user('bob');
select t.eq('the advisor hears when a task they set is overdue', t.n($$select * from notifications where kind = 'due' and title like 'Overdue%'$$), 1);
select t.as_user('peter');
select t.eq('another family hears nothing', t.n($$select * from notifications where kind = 'due'$$), 0);
select t.raises('nobody can run the due alerts but the server', $$select run_due_alerts()$$);
select t.raises('... nor read what was sent', 'select * from task_due_alerts');
select t.as_user('bob');
insert into task_comments (task_id, body) select id, 'See you Thursday' from tasks where title = 'Due soon for the whole family';
select t.as_user('margaret');
select t.eq('a comment on a whole-family task reaches the family', t.n($$select * from notifications where kind = 'comment' and title = 'Bob Embury commented on: Due soon for the whole family'$$), 1);
select t.as_user('david');
select t.eq('... every member', t.n($$select * from notifications where kind = 'comment' and title = 'Bob Embury commented on: Due soon for the whole family'$$), 1);
insert into task_comments (task_id, body) select id, 'Done by Friday' from tasks where title = 'Set by Heath for David';
select t.as_user('bob');
select t.eq('a family member''s comment reaches their advisor, even on a task someone else set', t.n($$select * from notifications where title = 'David Lau commented on: Set by Heath for David'$$), 1);
select t.as_user('heath');
select t.eq('... and whoever set it', t.n($$select * from notifications where title = 'David Lau commented on: Set by Heath for David'$$), 1);
select t.as_user('david');
select t.eq('... but not the writer', t.n($$select * from notifications where title like 'David Lau commented%'$$), 0);

-- ---------- Feature requests (0021)
select t.as_user('margaret');
select submit_feature_request('A family calendar', 'So we can see each other''s Academy sessions');
select t.as_user('cef');
select submit_feature_request('Cohort export for our board', null);
select t.as_user('eastside');
select submit_feature_request('Thank-you notes to donors', null);
select t.as_user('heath');
select submit_feature_request('Bulk invite', null);
select t.as_user('margaret');
select t.eq('families can suggest, and see their own', t.n('select * from my_feature_requests()'), 1);
select t.as_user('david');
select t.eq('... not even their own family''s', t.n('select * from my_feature_requests()'), 0);
select t.as_user('cef');
select t.eq('partners can suggest', t.n('select * from my_feature_requests()'), 1);
select t.as_user('eastside');
select t.eq('charities can suggest', t.n('select * from my_feature_requests()'), 1);
select t.raises('nobody reads suggestions directly', 'select * from feature_requests');
select t.eq('only the team sees everyone''s', t.n('select * from feature_request_list()'), 0);
select t.raises('only the team answers', $$select answer_feature_request((select id from my_feature_requests() limit 1), 'done')$$);
select t.raises('a title is needed', $$select submit_feature_request('', null)$$);
select t.as_akash();
select t.eq('the Ops lead hears of each new suggestion', t.n($$select * from notifications where kind = 'request' and title like '% suggested a feature'$$), 4);
select t.eq('the team sees every suggestion, from every kind of account', t.n('select distinct author_role from feature_request_list()'), 4);
select t.eq('... with where it came from', t.n($$select * from feature_request_list() where org_name in ('The Lau family', 'Entruvant')$$), 2);
select answer_feature_request((select id from feature_request_list() where title = 'A family calendar'), 'planned', 'Yes: it is on the roadmap as B7.', 'B7');
select t.as_user('margaret');
select t.eq('the sender reads the team''s reply', t.n($$select * from my_feature_requests() where status = 'planned' and reply like 'Yes%' and roadmap_item = 'B7'$$), 1);
select t.eq('... and is told in the bell', t.n($$select * from notifications where kind = 'request' and title like 'The Entruvant team answered%'$$), 1);
select t.eq('your suggestions are in your download', jsonb_array_length(export_my_feature_requests()), 1);

-- Discovery tracks (0022)
select t.as_user('bob');
select t.eq('advisor sets the family''s tracks', t.changed('update families set tracks = ''{family,business}'' where id = ''00000000-0000-0000-0000-00000000f001'''), 1);
select t.raises('a track must be family, business or giving', 'update families set tracks = ''{family,yacht}'' where id = ''00000000-0000-0000-0000-00000000f001''');
select t.raises('a family walks at least one track', 'update families set tracks = ''{}'' where id = ''00000000-0000-0000-0000-00000000f001''');
select t.as_user('margaret');
select t.eq('the family sees its tracks', t.n('select * from families where ''business'' = any(tracks)'), 1);
select t.eq('the family cannot change its own tracks', t.changed('update families set tracks = ''{giving}'''), 0);

-- Pathways (0023): a course shows when the family has reached its stage AND walks its track
reset role;
update families set stage = 'academy', tracks = '{family}' where id = '00000000-0000-0000-0000-00000000f001';
set role authenticated;
select t.as_user('margaret');
select t.eq('a family that does not walk Business never sees the Leadership Pathway', t.n($$select * from courses where track = 'business'$$), 0);
select t.eq('... nor its lessons', t.n($$select * from lessons l join courses c on c.id = l.course_id where c.program = 'Leadership Advantage'$$), 0);
reset role;
update families set tracks = '{family,business}' where id = '00000000-0000-0000-0000-00000000f001';
set role authenticated;
select t.as_user('margaret');
select t.eq('once it walks Business, all three programs open (21 courses)', t.n($$select * from courses where track = 'business'$$), 21);
reset role;
update families set stage = 'discovery' where id = '00000000-0000-0000-0000-00000000f001';
set role authenticated;
select t.as_user('margaret');
select t.eq('but not before it reaches the Academy stage', t.n($$select * from courses where track = 'business'$$), 0);
select t.as_user('bob');
select t.eq('staff see the whole pathway', t.n($$select * from courses where program is not null$$), 21);

-- Calendar and gatherings (0024)
select t.as_user('margaret');
select t.eq('families see no unpublished gatherings', t.n('select * from my_calendar()'), 0);
select t.raises('families cannot read events directly', 'select * from events');
select t.raises('families cannot publish', $$select publish_event((select id from team_events() limit 1), true)$$);
select t.as_user('bob');
select t.eq('the team sees the seeded plan', least(t.n($$select * from team_events() where kind = 'gathering' and notes <> ''$$), 10), 10);
select publish_event((select id from team_events() where title = 'Windrider Summit'), true);
select t.as_user('margaret');
select t.eq('a published gathering reaches the family', t.n($$select * from my_calendar() where title = 'Windrider Summit'$$), 1);
select t.raises('my_calendar never carries planning notes', $$select notes from my_calendar()$$);
select reply_event((select id from my_calendar() where title = 'Windrider Summit'), true);
select t.as_user('david');
select t.eq('the family sees who of them is going', t.n($$select jsonb_array_elements(replies) from my_calendar() where title = 'Windrider Summit'$$), 1);
select reply_event((select id from my_calendar() where title = 'Windrider Summit'), false);
select add_family_event('David''s graduation', '2027-06-01', null, 'Toronto', '');
reset role;
create table t.ev as select id from events where title = 'David''s graduation';
grant select on t.ev to authenticated;
set role authenticated;
select t.as_user('peter');
select t.eq('another family sees only a count', (select families_going from my_calendar() where title = 'Windrider Summit'), 1);
select t.eq('... and no names', t.n($$select jsonb_array_elements(replies) from my_calendar() where title = 'Windrider Summit'$$), 0);
select t.eq('... and never another family''s own dates', t.n($$select * from my_calendar() where kind = 'family'$$), 0);
select t.raises('nor can they remove one', $$select delete_event((select id from t.ev))$$);
select t.as_user('margaret');
select t.eq('the whole family sees a member''s date', t.n($$select * from my_calendar() where title = 'David''s graduation'$$), 1);
select t.raises('only the member who added it removes it', $$select delete_event((select id from my_calendar() where title = 'David''s graduation'))$$);
select t.as_user('heath');
select t.eq('an advisor who does not look after the family never sees its dates', t.n($$select * from team_events() where kind = 'family'$$), 0);
select t.raises('... nor can delete them', $$select delete_event((select id from t.ev))$$);
select t.as_user('bob');
select t.eq('its advisor does', t.n($$select * from team_events() where title = 'David''s graduation'$$), 1);
select t.eq('the team sees replies by name', t.n($$select * from event_reply_list((select id from team_events() where title = 'Windrider Summit'))$$), 2);
select t.as_user('david');
select delete_event((select id from my_calendar() where title = 'David''s graduation'));
select t.eq('your replies and dates are in your download', jsonb_array_length(export_my_calendar()->'replies'), 1);
select t.as_user('margaret', 'aal1');
select t.eq('without two-step the calendar is empty', t.n('select * from my_calendar()'), 0);

-- Hours (0025): the family sees its plan, never the log; advisers only their families; Ops invoices
select t.as_user('bob');
select apply_standard_hours('00000000-0000-0000-0000-00000000f001', 3);
select t.eq('the standard plan from the client journey', t.n($$select * from team_hour_lines('00000000-0000-0000-0000-00000000f001')$$), 16);
select t.eq('children''s Discovery is 8 hours per two children', (select allocated::bigint from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Discovery for your children'), 16);
select t.raises('a plan is applied once', $$select apply_standard_hours('00000000-0000-0000-0000-00000000f001', 0)$$);
select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'line_id', (select id from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Full Discovery conversation'), 'hours', 3.5, 'worked_on', '2026-12-01'));
select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'hours', 1, 'billable', false, 'note', 'Travel booking'));
select t.eq('time is logged against the line', (select (logged * 10)::bigint from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Full Discovery conversation'), 35);
select t.raises('nobody logs time for someone else (unless Ops)', $$select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'hours', 1, 'user_id', '00000000-0000-0000-0000-0000000000b1'))$$);
select t.raises('hours are positive and at most a day', $$select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'hours', 30))$$);
select t.raises('an advisor cannot invoice', $$select mark_invoiced('00000000-0000-0000-0000-00000000f001', current_date, 'INV-1')$$);
select t.eq('an advisor does not see the billing summary', t.n('select * from hours_summary()'), 0);
select t.as_user('heath');
select t.eq('another advisor sees none of this family''s hours', t.n($$select * from team_hour_lines('00000000-0000-0000-0000-00000000f001')$$), 0);
select t.eq('... nor its log', t.n($$select * from team_time_entries('00000000-0000-0000-0000-00000000f001')$$), 0);
select t.raises('... nor logs time against it', $$select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'hours', 1))$$);
select t.raises('... nor changes its plan', $$select apply_standard_hours('00000000-0000-0000-0000-00000000f001', 0)$$);
select t.raises('tables are closed', 'select * from time_entries');
select t.as_user('margaret');
select t.eq('the family sees its plan', t.n('select * from my_hours_plan()'), 16);
select t.raises('my_hours_plan never carries time logged', 'select logged from my_hours_plan()');
select t.eq('the family never sees the log', t.n($$select * from team_time_entries('00000000-0000-0000-0000-00000000f001')$$), 0);
select t.raises('the family cannot log time', $$select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'hours', 1))$$);
select t.as_user('peter');
select t.eq('another family sees nothing of it', t.n('select * from my_hours_plan()'), 0);
select t.as_akash();
select t.eq('Ops sees billable time not yet invoiced', (select (unbilled * 10)::bigint from hours_summary() where family_id = '00000000-0000-0000-0000-00000000f001'), 35);
select t.eq('Ops marks it invoiced', (mark_invoiced('00000000-0000-0000-0000-00000000f001', current_date, 'INV-2027-001') * 10)::bigint, 35);
select t.eq('... and nothing is left to bill', (select unbilled::bigint from hours_summary() where family_id = '00000000-0000-0000-0000-00000000f001'), 0);
select t.as_user('bob');
select t.raises('invoiced time cannot be removed', $$select delete_time((select id from team_time_entries('00000000-0000-0000-0000-00000000f001') where invoice_ref is not null))$$);
select delete_time((select id from team_time_entries('00000000-0000-0000-0000-00000000f001') where note = 'Travel booking'));
select t.eq('your own uninvoiced entry can be removed', t.n($$select * from team_time_entries('00000000-0000-0000-0000-00000000f001')$$), 1);

-- A document for one person (0026)
select t.as_user('bob');
insert into documents (family_id, title, kind, status, author_id, body, for_user_id)
values ('00000000-0000-0000-0000-00000000f001', 'Margaret''s Discovery Report', 'discovery', 'draft', '00000000-0000-0000-0000-0000000000b0', 'For Margaret only', '00000000-0000-0000-0000-0000000000a1');
update documents set status = 'published', published_at = now() where title = 'Margaret''s Discovery Report';
reset role;
create table t.doc as select id from documents where title = 'Margaret''s Discovery Report';
grant select on t.doc to authenticated;
set role authenticated;
select t.as_user('bob');
select t.raises('a document cannot be for someone outside the family', $$update documents set for_user_id = '00000000-0000-0000-0000-0000000000c1' where title = 'Margaret''s Discovery Report'$$);
select t.as_user('margaret');
select t.eq('the person it is for reads it', t.n($$select * from documents where title = 'Margaret''s Discovery Report'$$), 1);
select t.eq('... and is told', t.n($$select * from notifications where title like '%Margaret''s Discovery Report'$$), 1);
select t.as_user('david');
select t.eq('the rest of the family never sees it', t.n($$select * from documents where title = 'Margaret''s Discovery Report'$$), 0);
select t.eq('... nor hears of it', t.n($$select * from notifications where title like '%Margaret''s Discovery Report'$$), 0);
select t.raises('... nor can log a view of it', $$select record_document_view((select id from t.doc))$$);

-- Sharing a document written for you with your family (0029)
select t.as_user('bob');
select t.raises('the advisor cannot share a personal document for them', $$select share_my_document((select id from t.doc), true)$$);
select t.raises('... nor flip the flag directly', $$update documents set shared_with_family = true where title = 'Margaret''s Discovery Report'$$);
select t.as_user('david');
select t.raises('someone else in the family cannot share it', $$select share_my_document((select id from t.doc), true)$$);
select t.as_user('margaret');
select share_my_document((select id from t.doc), true);
select t.eq('the person it is for shares it', t.n($$select * from documents where title = 'Margaret''s Discovery Report' and shared_with_family$$), 1);
select t.as_user('david');
select t.eq('the family now reads it', t.n($$select * from documents where title = 'Margaret''s Discovery Report'$$), 1);
select t.eq('... and is told it was shared', t.n($$select * from notifications where title like '%shared a document%'$$), 1);
select record_document_view((select id from t.doc));
select t.as_user('peter');
select t.eq('another family still never sees it', t.n($$select * from documents where title = 'Margaret''s Discovery Report'$$), 0);
select t.as_user('margaret');
select share_my_document((select id from t.doc), false);
select t.as_user('david');
select t.eq('once taken back, the family no longer sees it', t.n($$select * from documents where title = 'Margaret''s Discovery Report'$$), 0);
select t.as_user('bob');
select t.eq('the sharing and taking back are in the advisor''s access log', t.n($$select * from audit_events where action in ('shared_document', 'unshared_document')$$), 2);
select t.eq('... and the family member''s view', t.n($$select * from audit_events where action = 'viewed_document' and target = 'Margaret''s Discovery Report' and actor_id = '00000000-0000-0000-0000-0000000000a2'$$), 1);
select t.eq('the advisor sees it throughout', t.n($$select * from documents where title = 'Margaret''s Discovery Report'$$), 1);

-- Academy 2 (0027): quizzes marked on the server, private notes, family-only discussion, feedback, sessions
select t.as_user('bob');
insert into lessons (course_id, ord, title, kind, quiz, pass_mark)
values ('00000000-0000-0000-0000-00000000e001', 2, 'Check your understanding', 'quiz', '[{"q":"One?","options":["a","b"]},{"q":"Two?","options":["a","b","c"]}]', 100);
reset role;
create table t.quiz as select id from lessons where title = 'Check your understanding';
grant select on t.quiz to authenticated;
set role authenticated;
select t.as_user('bob');
select t.raises('a quiz key needs one answer per question', $$select save_quiz_key((select id from t.quiz), '{1}')$$);
select t.raises('... and each answer must be one of the options', $$select save_quiz_key((select id from t.quiz), '{1,5}')$$);
select save_quiz_key((select id from t.quiz), '{1,2}');
select t.eq('staff read the answers back', (select quiz_key((select id from t.quiz)))[2], 2);
select t.as_user('margaret');
select t.raises('quiz answers are closed to families', 'select * from quiz_keys');
select t.eq('... and quiz_key gives them nothing', coalesce(array_length((select quiz_key((select id from t.quiz))), 1), 0), 0);
select t.raises('every question must be answered', $$select submit_quiz((select id from t.quiz), '{1}')$$);
select t.eq('half right scores 50', (submit_quiz((select id from t.quiz), '{1,0}') ->> 'score')::bigint, 50);
select t.eq('... and below the pass mark the lesson is not complete', t.n($$select * from lesson_progress where lesson_id = (select id from t.quiz)$$), 0);
select t.eq('all right scores 100', (submit_quiz((select id from t.quiz), '{1,2}') ->> 'score')::bigint, 100);
select t.eq('... and completes the lesson', t.n($$select * from lesson_progress where lesson_id = (select id from t.quiz)$$), 1);
select t.raises('quiz results cannot be written directly', $$insert into quiz_results (user_id, lesson_id, family_id, score) values ('00000000-0000-0000-0000-0000000000a1', (select id from t.quiz), '00000000-0000-0000-0000-00000000f001', 100)$$);
select save_lesson_note('00000000-0000-0000-0000-0000000e0101', 'My private thought');
select touch_lesson('00000000-0000-0000-0000-0000000e0101', 95);
select t.eq('my notes come back to me', (select count(*) from jsonb_object_keys(my_course('00000000-0000-0000-0000-00000000e001') -> 'notes')), 1);
select t.eq('my place comes back to me', (select seconds::bigint from my_last_lesson()), 95);
select t.raises('notes cannot be read directly', 'select * from lesson_notes');
select t.raises('a locked course cannot be opened', $$select my_course('00000000-0000-0000-0000-00000000e003')$$);
select t.raises('... nor its lessons visited', $$select touch_lesson('00000000-0000-0000-0000-0000000e0301', 1)$$);
select t.raises('... nor noted', $$select save_lesson_note('00000000-0000-0000-0000-0000000e0301', 'x')$$);
select add_lesson_comment('00000000-0000-0000-0000-0000000e0101', 'What did everyone write?');
select t.raises('a family cannot comment into another family', $$select add_lesson_comment('00000000-0000-0000-0000-0000000e0101', 'x', '00000000-0000-0000-0000-00000000f002')$$);
select t.as_user('david');
select t.eq('the family sees the discussion', jsonb_array_length(my_course('00000000-0000-0000-0000-00000000e001') -> 'comments'), 1);
select t.eq('... and is told', t.n($$select * from notifications where title like '%commented on “Reflection”'$$), 1);
select t.eq('another member never sees my notes', (select count(*) from jsonb_object_keys(my_course('00000000-0000-0000-0000-00000000e001') -> 'notes')), 0);
select t.eq('... nor my quiz score', (select count(*) from jsonb_object_keys(my_course('00000000-0000-0000-0000-00000000e001') -> 'quiz')), 0);
select t.raises('nobody removes someone else''s comment', $$select delete_lesson_comment((my_course('00000000-0000-0000-0000-00000000e001') -> 'comments' -> 0 ->> 'id')::uuid)$$);
select t.as_user('peter');
select t.eq('another family never sees the discussion', jsonb_array_length(my_course('00000000-0000-0000-0000-00000000e001') -> 'comments'), 0);
select t.as_user('heath');
select t.raises('another advisor cannot join the discussion', $$select add_lesson_comment('00000000-0000-0000-0000-0000000e0101', 'x', '00000000-0000-0000-0000-00000000f001')$$);
select t.raises('... nor give feedback', $$select give_feedback('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000e0101', 'x')$$);
select t.eq('... and sees nothing of the family''s Academy', jsonb_array_length(team_academy('00000000-0000-0000-0000-00000000f001') -> 'quiz'), 0);
select t.as_user('bob');
select add_lesson_comment('00000000-0000-0000-0000-0000000e0101', 'Lovely to see this, everyone.', '00000000-0000-0000-0000-00000000f001');
select t.raises('feedback needs a submission', $$select give_feedback('00000000-0000-0000-0000-0000000000a1', (select id from lessons where title = 'Locked lesson'), 'x')$$);
select give_feedback('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000e0101', 'A thoughtful reflection.');
select t.eq('the advisor sees quiz scores', jsonb_array_length(team_academy('00000000-0000-0000-0000-00000000f001') -> 'quiz'), 1);
select t.eq('... and the discussion', jsonb_array_length(team_academy('00000000-0000-0000-0000-00000000f001') -> 'comments'), 2);
select t.eq('... but never anyone''s notes', (team_academy('00000000-0000-0000-0000-00000000f001') ? 'notes')::int, 0);
select save_course_session(jsonb_build_object('course_id', '00000000-0000-0000-0000-00000000e002', 'starts', now() + interval '7 days', 'place', 'Zoom', 'join_url', 'https://example.com/j'));
select save_course_session(jsonb_build_object('course_id', '00000000-0000-0000-0000-00000000e001', 'family_id', '00000000-0000-0000-0000-00000000f001', 'starts', now() + interval '3 days', 'place', 'The Lau home'));
select t.raises('a session link must be https', $$select save_course_session(jsonb_build_object('course_id', '00000000-0000-0000-0000-00000000e001', 'starts', now(), 'join_url', 'http://x'))$$);
select t.as_user('heath');
select t.raises('an advisor cannot schedule for a family they do not advise', $$select save_course_session(jsonb_build_object('course_id', '00000000-0000-0000-0000-00000000e001', 'family_id', '00000000-0000-0000-0000-00000000f001', 'starts', now()))$$);
select t.as_user('margaret');
select t.eq('the person sees their feedback', (select count(*) from jsonb_object_keys(my_course('00000000-0000-0000-0000-00000000e001') -> 'feedback')), 1);
select t.eq('... and is told', t.n($$select * from notifications where title like '%left feedback on “Reflection”'$$), 1);
select t.eq('the family sees its own session', jsonb_array_length(my_course('00000000-0000-0000-0000-00000000e001') -> 'sessions'), 1);
select t.eq('... and sessions for everyone', jsonb_array_length(my_course('00000000-0000-0000-0000-00000000e002') -> 'sessions'), 1);
select t.raises('a family cannot schedule sessions', $$select save_course_session(jsonb_build_object('course_id', '00000000-0000-0000-0000-00000000e001', 'starts', now()))$$);
select t.as_user('david');
select t.eq('another member never sees my feedback', (select count(*) from jsonb_object_keys(my_course('00000000-0000-0000-0000-00000000e001') -> 'feedback')), 0);
select t.as_user('peter');
select t.eq('another family never sees this family''s session', jsonb_array_length(my_course('00000000-0000-0000-0000-00000000e001') -> 'sessions'), 0);
select t.raises('... nor a course its stage has not reached', $$select my_course('00000000-0000-0000-0000-00000000e002')$$);
select t.as_user('margaret', 'aal1');
select t.raises('without two-step, no Academy extras', $$select my_course('00000000-0000-0000-0000-00000000e001')$$);

-- Badges and profiles (0028)
select t.as_user('margaret');
select t.raises('badges are closed to direct reads', 'select * from course_badges');
select t.raises('... and profiles too', 'select * from member_profiles');
select t.eq('finishing every lesson of a course earns its badge', jsonb_array_length(member_profile('00000000-0000-0000-0000-0000000000a1') -> 'badges'), 1);
select t.raises('a profile line is kept short', $$select save_my_profile(repeat('x', 281), false)$$);
select save_my_profile('Grandmother of five. Learning to listen.', false);
select t.eq('my line comes back to me', (select (member_profile('00000000-0000-0000-0000-0000000000a1') ->> 'about' = 'Grandmother of five. Learning to listen.')::int), 1);
reset role;
insert into courses (id, stage, title) values ('00000000-0000-0000-0000-00000000e009', 'snapshot', 'Two-part course');
insert into lessons (id, course_id, ord, title, kind) values
  ('00000000-0000-0000-0000-0000000e0901', '00000000-0000-0000-0000-00000000e009', 1, 'Part one', 'reading'),
  ('00000000-0000-0000-0000-0000000e0902', '00000000-0000-0000-0000-00000000e009', 2, 'Part two', 'reading');
insert into lesson_progress (user_id, family_id, lesson_id) values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000e0901');
set role authenticated;
select t.as_user('david');
select t.eq('part of a course earns nothing', (select count(*) from jsonb_array_elements(member_profile('00000000-0000-0000-0000-0000000000a2') -> 'badges') b where b ->> 'title' = 'Two-part course'), 0);
select t.eq('a badge earned is kept when a lesson is added later', jsonb_array_length(member_profile('00000000-0000-0000-0000-0000000000a2') -> 'badges'), 1);
select t.eq('my family sees my badges', jsonb_array_length(member_profile('00000000-0000-0000-0000-0000000000a1') -> 'badges'), 1);
select t.eq('... and the family''s badge list', t.n($$select * from family_badges('00000000-0000-0000-0000-00000000f001')$$), 2);
select t.as_user('peter');
select t.raises('another family cannot see a profile that is not public', $$select member_profile('00000000-0000-0000-0000-0000000000a1')$$);
select t.eq('... nor the family''s badges', t.n($$select * from family_badges('00000000-0000-0000-0000-00000000f001')$$), 0);
select t.as_user('margaret');
select save_my_profile('Grandmother of five. Learning to listen.', true);
select t.as_user('peter');
select t.eq('once public, another family sees the badges', jsonb_array_length(member_profile('00000000-0000-0000-0000-0000000000a1') -> 'badges'), 1);
select t.eq('... but not how she is related', (member_profile('00000000-0000-0000-0000-0000000000a1') ? 'relation' and member_profile('00000000-0000-0000-0000-0000000000a1') ->> 'relation' is not null)::int, 0);
select t.as_user('heath');
select t.raises('another advisor cannot see a family''s profiles that are not public', $$select member_profile('00000000-0000-0000-0000-0000000000a2')$$);
select t.as_user('bob');
select t.raises('advisors have no member profile to save', $$select save_my_profile('x', true)$$);
select t.eq('the family''s advisor sees every badge', t.n($$select * from family_badges('00000000-0000-0000-0000-00000000f001')$$), 2);
select t.raises('nobody writes badges directly', $$insert into course_badges (user_id, course_id, family_id) values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000f001')$$);
select t.as_user('margaret', 'aal1');
select t.raises('without two-step, no profiles', $$select member_profile('00000000-0000-0000-0000-0000000000a1')$$);

-- Versions and folders (0032)
reset role;
create table t.okafor_folder as select id from document_folders where family_id = '00000000-0000-0000-0000-00000000f002' limit 1;
grant select on t.okafor_folder to authenticated;
set role authenticated;
select t.as_user('bob');
select t.eq('every family starts with four folders', t.n($$select * from family_folders('00000000-0000-0000-0000-00000000f001')$$), 4);
select file_document('00000000-0000-0000-0000-00000000d001', (select id from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'Your journey'));
update documents set body = 'Revised after our conversation' where id = '00000000-0000-0000-0000-00000000d001';
select t.eq('revising a published document keeps the earlier version', t.n($$select * from document_history('00000000-0000-0000-0000-00000000d001')$$), 1);
select t.eq('... and moves it on to version 2', (select version from documents where id = '00000000-0000-0000-0000-00000000d001'), 2);
update documents set folder_id = null where id = '00000000-0000-0000-0000-00000000d001';
select t.eq('filing alone makes no new version', (select version from documents where id = '00000000-0000-0000-0000-00000000d001'), 2);
select file_document('00000000-0000-0000-0000-00000000d001', (select id from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'Your journey'));
select t.raises('a published document cannot go back to draft', $$update documents set status = 'draft' where id = '00000000-0000-0000-0000-00000000d001'$$);
select t.raises('who a published document is for cannot change', $$update documents set for_user_id = '00000000-0000-0000-0000-0000000000a2' where title = 'Margaret''s Discovery Report'$$);
select save_folder('00000000-0000-0000-0000-00000000f001', null, null, 'For Margaret');
select t.raises('two folders cannot share a name', $$select save_folder('00000000-0000-0000-0000-00000000f001', null, null, 'for margaret')$$);
select file_document((select id from t.doc), (select id from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'For Margaret'));
select save_folder('00000000-0000-0000-0000-00000000f001', null, (select id from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'Giving'), 'Foundation');
select t.raises('folders go one level deep', $$select save_folder('00000000-0000-0000-0000-00000000f001', null, (select id from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'Foundation'), 'Too deep')$$);
select t.raises('a folder with something in it cannot be deleted', $$select delete_folder((select id from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'For Margaret'))$$);
select t.as_user('margaret');
select t.eq('the family reads the earlier version', t.n($$select * from document_history('00000000-0000-0000-0000-00000000d001')$$), 1);
select t.eq('... and was told it was updated, never what changed', t.n($$select * from notifications where title like '%updated a document: Snapshot'$$), 1);
select t.eq('a member sees only folders holding something she may read', (select (string_agg(name, ', ' order by name) = 'For Margaret, Your journey')::int from family_folders('00000000-0000-0000-0000-00000000f001')), 1);
select t.raises('folders are closed to direct reads', 'select * from document_folders');
select t.raises('members do not file', $$select save_folder('00000000-0000-0000-0000-00000000f001', null, null, 'Mine')$$);
select t.raises('... nor move documents', $$select file_document('00000000-0000-0000-0000-00000000d001', null)$$);
select t.as_user('david');
select t.eq('her brother does not even see the name of her folder', t.n($$select * from family_folders('00000000-0000-0000-0000-00000000f001') where name = 'For Margaret'$$), 0);
select t.raises('... nor the history of her document', $$select document_history((select id from t.doc))$$);
select t.as_user('peter');
select t.raises('another family sees no folders', $$select family_folders('00000000-0000-0000-0000-00000000f001')$$);
select t.raises('... and no history', $$select document_history('00000000-0000-0000-0000-00000000d001')$$);
select t.as_user('heath');
select t.raises('another advisor cannot file here', $$select save_folder('00000000-0000-0000-0000-00000000f001', null, null, 'x')$$);
select t.as_user('bob');
select t.raises('a document cannot go in another family''s folder', $$select file_document('00000000-0000-0000-0000-00000000d001', (select id from t.okafor_folder))$$);

-- Travel preferences (0033): to Ops only
reset role;
create table t.trip (id uuid);
grant select, insert on t.trip to authenticated;
set role authenticated;
select t.as_user('margaret');
insert into t.trip select submit_travel(null, 'Cornerstone', '{"from_city": "Toronto", "airport": "YYZ", "arrive": "2027-05-14", "depart": "2027-05-17", "cabin": "business", "seat": "aisle", "transfer": "car", "room": "king", "dietary": ["gluten_free"], "allergy": "severe", "dietary_note": "Coeliac"}');
select t.eq('a member sends her travel preferences', t.n('select * from my_travel()'), 1);
select t.raises('an unexpected field is refused', $$select submit_travel(null, 'Cornerstone', '{"from_city": "Toronto", "arrive": "2027-05-14", "depart": "2027-05-17", "cabin": "business", "transfer": "car", "room": "king", "passport": "X1"}')$$);
select t.raises('departure before arrival is refused', $$select submit_travel(null, 'Cornerstone', '{"from_city": "Toronto", "arrive": "2027-05-14", "depart": "2027-05-10", "cabin": "business", "transfer": "car", "room": "king"}')$$);
select t.raises('an unknown dietary choice is refused', $$select submit_travel(null, 'Cornerstone', '{"from_city": "Toronto", "arrive": "2027-05-14", "depart": "2027-05-17", "cabin": "business", "transfer": "car", "room": "king", "dietary": ["anything"]}')$$);
select t.raises('travel requests are closed to direct reads', 'select * from travel_requests');
select t.as_user('david');
select t.eq('her brother never sees them', t.n('select * from my_travel()'), 0);
select t.raises('... nor can change them', $$select submit_travel((select id from t.trip), 'Cornerstone', '{"from_city": "Paris", "arrive": "2027-05-14", "depart": "2027-05-17", "cabin": "economy", "transfer": "own", "room": "twin"}')$$);
select t.as_user('bob');
select t.raises('the family''s advisor does not see them', 'select * from travel_requests_ops()');
select t.raises('... nor sends them', $$select submit_travel(null, 'Cornerstone', '{"from_city": "Toronto", "arrive": "2027-05-14", "depart": "2027-05-17", "cabin": "business", "transfer": "car", "room": "king"}')$$);
select t.as_akash();
select t.eq('Ops sees the request', t.n('select * from travel_requests_ops()'), 1);
select t.eq('... and was told', t.n($$select * from notifications where title like 'Margaret Lau sent travel preferences%'$$), 1);
select set_travel_status((select id from t.trip), 'booked', 'Flights and car confirmed');
select t.as_user('margaret');
select t.eq('she is told it is booked', t.n($$select * from notifications where title like 'Your travel is booked%'$$), 1);
select t.raises('a booked request cannot be changed from the portal', $$select submit_travel((select id from t.trip), 'Cornerstone', '{"from_city": "Toronto", "arrive": "2027-05-14", "depart": "2027-05-18", "cabin": "business", "transfer": "car", "room": "king"}')$$);
select t.as_user('margaret', 'aal1');
select t.eq('without two-step, nothing', t.n('select * from my_travel()'), 0);
select t.as_user('peter');
select t.raises('another family cannot set a status', $$select set_travel_status((select id from t.trip), 'closed', '')$$);

-- Specialists (0034): directory, introductions to Ops, commercial disclosure, the family's say
reset role;
create table t.spec (id uuid, kind text);
grant select, insert on t.spec to authenticated;
set role authenticated;
select t.raises('the directory is closed to direct reads', 'select * from specialists');
select t.raises('requests are closed to direct reads', 'select * from specialist_requests');
select t.as_user('bob');
select t.raises('only Operations edits the list', $$select save_specialist(null, 'Fieldstone Cyber', 'technology', '', '{}', '', '', '', null, true)$$);
select t.as_akash();
insert into t.spec select save_specialist(null, 'Fieldstone Cyber', 'technology', 'Home and family-office cyber security', '{"Device audit","Staff training"}', 'Toronto', 'https://example.com', '', '2026-11-20', true), 'plain';
insert into t.spec select save_specialist(null, 'Harrow & Vane', 'legal', 'Trusts and estates', '{}', 'London', '', 'Entruvant receives a referral fee from this firm.', '2026-11-02', true), 'paid';
insert into t.spec select save_specialist(null, 'Old Firm', 'tax', '', '{}', '', '', '', null, false), 'off';
select t.raises('a website must be https', $$select save_specialist(null, 'X', 'tax', '', '{}', '', 'http://x.com', '', null, true)$$);
select t.raises('an unknown area is refused', $$select save_specialist(null, 'X', 'astrology', '', '{}', '', '', '', null, true)$$);
select t.eq('staff see every firm, switched off included', t.n('select * from specialist_directory()'), 3);
select t.as_user('margaret');
select t.eq('a member sees the active firms only', t.n('select * from specialist_directory()'), 2);
insert into t.spec select request_specialist((select id from t.spec where kind = 'plain'), 'A review of our home network', false, ''), 'req';
select t.eq('she asks for an introduction', t.n('select * from specialist_requests_list()'), 1);
select t.eq('... not shared with the firm unless she says so', t.n('select * from specialist_requests_list() where not share_journey'), 1);
select t.raises('asking twice while open is refused', $$select request_specialist((select id from t.spec where kind = 'plain'), 'Again', false, '')$$);
select t.raises('a firm with a commercial link needs the disclosure read', $$select request_specialist((select id from t.spec where kind = 'paid'), 'A will review', true, '')$$);
select t.raises('... the exact wording', $$select request_specialist((select id from t.spec where kind = 'paid'), 'A will review', true, 'Something else')$$);
insert into t.spec select request_specialist((select id from t.spec where kind = 'paid'), 'A will review', true, 'Entruvant receives a referral fee from this firm.'), 'req2';
select t.eq('... and once read, the request records what she saw', t.n($$select * from specialist_requests_list() where commercial_seen like 'Entruvant receives%'$$), 1);
select t.raises('a switched-off firm cannot be asked for', $$select request_specialist((select id from t.spec where kind = 'off'), 'Tax', false, '')$$);
select t.raises('members cannot make the introduction themselves', $$select set_specialist_request((select id from t.spec where kind = 'req'), 'introduced', '')$$);
select t.as_user('david');
select t.eq('her brother does not see her requests', t.n('select * from specialist_requests_list()'), 0);
select t.as_user('bob');
select t.eq('the family''s advisor sees them', t.n('select * from specialist_requests_list()'), 2);
select t.eq('... and was told, without the firm''s name', t.n($$select * from notifications where title = 'Margaret Lau asked for an introduction'$$), 2);
select t.raises('... but does not make the introduction', $$select set_specialist_request((select id from t.spec where kind = 'req'), 'introduced', '')$$);
select t.as_user('heath');
select t.eq('another advisor sees none', t.n('select * from specialist_requests_list()'), 0);
select t.as_akash();
select t.eq('Ops sees every request', t.n('select * from specialist_requests_list()'), 2);
select t.eq('... and was told', t.n($$select * from notifications where title = 'Margaret Lau asked for an introduction'$$), 2);
select set_specialist_request((select id from t.spec where kind = 'req'), 'introduced', 'Email sent to you both');
select t.as_user('margaret');
select t.eq('she is told the introduction is made', t.n($$select * from notifications where title = 'Your introduction has been made'$$), 1);
select t.eq('... and sees the note', t.n($$select * from specialist_requests_list() where status = 'introduced' and ops_note = 'Email sent to you both'$$), 1);
select t.as_user('margaret', 'aal1');
select t.eq('without two-step, no directory', t.n('select * from specialist_directory()'), 0);
select t.as_user('peter');
select t.eq('another family sees none of her requests', t.n('select * from specialist_requests_list()'), 0);
select t.as_user('cef');
select t.eq('a partner does not see the directory', t.n('select * from specialist_directory()'), 0);
select t.raises('... nor asks for introductions', $$select request_specialist((select id from t.spec where kind = 'plain'), 'x', false, '')$$);

-- Insights (0035): own marks, counts for staff only, featured by Ops
select t.raises('reading marks are closed to direct reads', 'select * from insight_marks');
select t.as_user('margaret');
select mark_insight('preparing-heirs', true, null);
select mark_insight('values-not-money', null, true);
select t.eq('she sees her own marks', t.n('select * from my_insights()'), 2);
select mark_insight('values-not-money', null, false);
select t.eq('... and can take one off her saved list', t.n('select * from my_insights() where saved_at is not null'), 0);
select t.raises('a bad slug is refused', $$select mark_insight('../etc', true, null)$$);
select t.raises('families do not see counts', 'select * from insight_counts()');
select t.raises('... nor choose the featured article', $$select set_featured_insight('preparing-heirs')$$);
select t.as_user('david');
select t.eq('her brother does not see her reading', t.n('select * from my_insights()'), 0);
select mark_insight('preparing-heirs', true, true);
select t.as_user('bob');
select mark_insight('preparing-heirs', true, null);
select t.eq('staff see how many family members read an article', (select readers from insight_counts() where slug = 'preparing-heirs'), 2);
select t.eq('... and saved it', (select saves from insight_counts() where slug = 'preparing-heirs'), 1);
select t.raises('only Operations chooses the featured article', $$select set_featured_insight('preparing-heirs')$$);
select t.as_akash();
select set_featured_insight('giving-as-a-family');
select t.as_user('peter');
select t.eq('every family sees the featured article', (featured_insight() = 'giving-as-a-family')::int, 1);
select t.as_user('cef');
select t.raises('a partner keeps no reading marks', $$select mark_insight('preparing-heirs', true, null)$$);
select t.as_user('margaret', 'aal1');
select t.eq('without two-step, no marks', t.n('select * from my_insights()'), 0);

-- Partner portal (0036): workspace, joint plan, impact, co-branded documents
reset role;
update profiles set team_role = 'sales' where email = 'heath@entruvant.com';
insert into partners (id, name) values ('00000000-0000-0000-0000-00000000aa02', 'Other Forum');
create table t.pp (id uuid, kind text);
grant select, insert on t.pp to authenticated;
set role authenticated;
select t.raises('partner tables are closed to direct reads', 'select * from partner_workspaces');
select t.raises('... plan items too', 'select * from partner_plan_items');
select t.raises('... and documents', 'select * from partner_docs');
select t.as_user('bob');
select t.raises('delivery cannot edit a partnership', $$select save_partner_workspace('00000000-0000-0000-0000-00000000aa01', 'x', '[]', null)$$);
select t.eq('... but can read it', t.n($$select * from partner_workspace('00000000-0000-0000-0000-00000000aa01')$$), 1);
select t.as_user('heath');
select save_partner_workspace('00000000-0000-0000-0000-00000000aa01', 'Bring the Journey to CEF members.', '[{"heading": "Term", "text": "Twelve months"}, {"heading": "Referrals", "text": "No fee either way"}]', '00000000-0000-0000-0000-0000000000b1');
select t.raises('an agreement part needs a heading', $$select save_partner_workspace('00000000-0000-0000-0000-00000000aa01', 'x', '[{"text": "no heading"}]', null)$$);
select t.raises('the lead must be on the team', $$select save_partner_workspace('00000000-0000-0000-0000-00000000aa01', 'x', '[]', '00000000-0000-0000-0000-0000000000a1')$$);
insert into t.pp select save_partner_plan_item(null, '00000000-0000-0000-0000-00000000aa01', 'Announce the cohort to members', 'partner', '2027-01-20'), 'heath';
insert into t.pp select save_partner_doc(null, '00000000-0000-0000-0000-00000000aa01', 'Invitation to the cohort', 'invitation', 'Dear members', true), 'pub';
insert into t.pp select save_partner_doc(null, '00000000-0000-0000-0000-00000000aa01', 'Draft report', 'report', 'Not yet', false), 'draft';
select t.raises('an unknown document kind is refused', $$select save_partner_doc(null, '00000000-0000-0000-0000-00000000aa01', 'X', 'secret', '', true)$$);
select t.as_user('cef');
select t.eq('the partner reads its workspace', t.n($$select * from partner_workspace(null) where opportunity like 'Bring the Journey%' and lead_name = 'Heath Stone'$$), 1);
select t.eq('... with the agreement outline', (select jsonb_array_length(agreement) from partner_workspace(null)), 2);
select t.raises('... but not another partner''s', $$select * from partner_workspace('00000000-0000-0000-0000-00000000aa02')$$);
select t.eq('the partner sees published documents only', t.n('select * from partner_docs_list(null)'), 1);
select t.raises('... and cannot write them', $$select save_partner_doc(null, null, 'Mine', 'other', '', true)$$);
select t.raises('... nor edit the workspace', $$select save_partner_workspace('00000000-0000-0000-0000-00000000aa01', 'x', '[]', null)$$);
select t.eq('the partner sees the joint plan', t.n('select * from partner_plan(null)'), 1);
insert into t.pp select save_partner_plan_item(null, null, 'Book the venue', 'partner', null), 'cef';
select t.eq('... and adds to it', t.n('select * from partner_plan(null)'), 2);
select set_partner_plan_done((select id from t.pp where kind = 'heath'), true);
select t.eq('... and ticks either side''s items', t.n('select * from partner_plan(null) where done_at is not null'), 1);
select t.raises('... but changes only the items it added', $$select save_partner_plan_item((select id from t.pp where kind = 'heath'), null, 'Changed', 'entruvant', null)$$);
select t.raises('... and removes only its own', $$select delete_partner_plan_item((select id from t.pp where kind = 'heath'))$$);
select delete_partner_plan_item((select id from t.pp where kind = 'cef'));
select t.eq('... which it can', t.n('select * from partner_plan(null)'), 1);
select t.eq('impact counts the families it introduced', (select families from partner_impact(null)), 2);
select t.eq('... with two families, member, lesson and badge totals stay hidden', t.n('select * from partner_impact(null) where members is null and lessons is null and badges is null'), 1);
select t.eq('... and stages are counted', ((select in_stage from partner_impact(null)) = '{"discovery": 1, "snapshot": 1}'::jsonb)::int, 1);
select t.raises('... never another partner''s', $$select * from partner_impact('00000000-0000-0000-0000-00000000aa02')$$);
select t.as_user('heath');
select t.eq('Sales was told the partner added to the plan', t.n($$select * from notifications where title = 'CEF added to the joint plan'$$), 1);
select t.eq('staff see the totals', t.n('select * from partner_impact(''00000000-0000-0000-0000-00000000aa01'') where members is not null'), 1);
select t.eq('staff list every partnership', t.n('select * from staff_partners()'), 2);
select t.eq('staff see drafts too', t.n($$select * from partner_docs_list('00000000-0000-0000-0000-00000000aa01')$$), 2);
select t.as_user('margaret');
select t.raises('a family member reads no partnership', $$select * from partner_workspace('00000000-0000-0000-0000-00000000aa01')$$);
select t.raises('... nor its impact', $$select * from partner_impact('00000000-0000-0000-0000-00000000aa01')$$);
select t.raises('... nor the list of partnerships', 'select * from staff_partners()');
select t.as_user('eastside');
select t.raises('a charity reads no partnership', $$select * from partner_plan('00000000-0000-0000-0000-00000000aa01')$$);

-- Charity portal (0037): gifts without amounts, naming by choice, updates, rota, due diligence
reset role;
insert into charities (id, name) values ('00000000-0000-0000-0000-00000000cc02', 'Other Charity');
create table t.cg (id uuid, kind text);
grant select, insert on t.cg to authenticated;
set role authenticated;
select t.raises('gifts are closed to direct reads', 'select * from charity_gifts');
select t.raises('... updates too', 'select * from charity_updates');
select t.raises('... the rota too', 'select * from volunteer_signups');
select t.raises('... and due diligence documents', 'select * from charity_dd_items');
select t.as_user('margaret');
select t.raises('a family member does not record gifts', $$select record_gift(null, '00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-00000000f001', 'gift', '', null)$$);
select t.as_user('lawrence');
insert into t.cg select record_gift(null, '00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-00000000f001', 'pledge', 'Winter beds', '2027-01-10'), 'lau';
insert into t.cg select record_gift(null, '00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-00000000f002', 'gift', '', null), 'okafor';
select t.raises('an unknown kind is refused', $$select record_gift(null, '00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-00000000f001', 'loan', '', null)$$);
select t.eq('gifts store no amount', t.n($$select * from information_schema.columns where table_name = 'charity_gifts' and column_name ~ 'amount|value|sum|total|currency'$$), 0);
select t.as_user('eastside');
select t.eq('the charity sees gifts to it', t.n('select * from gift_list()'), 2);
select t.eq('... without a family name unless the family chose to be named', t.n('select * from gift_list() where family_name is null and family_id is null'), 2);
select set_gift_status((select id from t.cg where kind = 'lau'), 'received');
select t.raises('... and cannot set a gift back to pledged', $$select set_gift_status((select id from t.cg where kind = 'lau'), 'pledged')$$);
select t.raises('... nor record a gift', $$select record_gift(null, '00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-00000000f001', 'gift', '', null)$$);
select t.as_user('margaret');
select t.eq('a member sees her family''s gifts', t.n('select * from gift_list()'), 1);
select set_gift_named((select id from t.cg where kind = 'lau'), true);
select t.raises('... and cannot name another family', $$select set_gift_named((select id from t.cg where kind = 'okafor'), true)$$);
select t.as_user('eastside');
select t.eq('once named, the charity sees the family name', t.n($$select * from gift_list() where family_name = 'The Lau family'$$), 1);
select t.eq('... but still no family id', t.n('select * from gift_list() where family_id is not null'), 0);
select set_gift_status((select id from t.cg where kind = 'lau'), 'thanked');
insert into t.cg select post_charity_update('Winter appeal', 'Forty beds open this week'), 'upd';
insert into t.cg select save_volunteer_slot(null, 'Evening meal', now() + interval '3 days', now() + interval '3 days 3 hours', 'Main hall', 1, ''), 'slot';
select t.as_user('margaret');
select t.eq('she is told the charity said thank you', t.n($$select * from notifications where title = 'A charity you give to has said thank you'$$), 1);
select t.eq('... and of its update, without the charity named', t.n($$select * from notifications where title = 'An update from a charity you give to'$$), 1);
select t.eq('donor families read the charity''s updates', t.n('select * from charity_update_list()'), 1);
select t.eq('... and see its rota', t.n('select * from volunteer_rota()'), 1);
select t.eq('... without the names of who signed up', t.n('select * from volunteer_rota() where volunteers is null'), 1);
select volunteer((select id from t.cg where kind = 'slot'), true);
select t.eq('she signs up', t.n('select * from volunteer_rota() where mine and taken = 1'), 1);
select t.as_user('david');
select t.raises('a full slot refuses more', $$select volunteer((select id from t.cg where kind = 'slot'), true)$$);
select t.as_user('eastside');
select t.eq('the charity sees who volunteered, by name', t.n($$select * from volunteer_rota() where volunteers = '{"Margaret Lau"}'$$), 1);
select t.raises('the charity cannot post for another charity''s rota', $$select delete_volunteer_slot(gen_random_uuid())$$);
select t.raises('a due diligence document needs a file or a link', $$select save_dd_item(null, 'accounts', 'Accounts 2025', null, '', '', null)$$);
select t.raises('... and a file must be in its own folder', $$select save_dd_item(null, 'accounts', 'Accounts 2025', '00000000-0000-0000-0000-00000000cc02/a.pdf', '', '', null)$$);
insert into t.cg select save_dd_item(null, 'accounts', 'Accounts 2025', '00000000-0000-0000-0000-00000000cc01/accounts.pdf', '', '', null), 'dd';
select t.eq('the charity sees its documents', t.n('select * from dd_items(null)'), 1);
select t.raises('... and cannot review them', $$select review_dd_item((select id from t.cg where kind = 'dd'), 'reviewed', '')$$);
select t.as_user('peter');
select t.eq('a family that gives also sees updates', t.n('select * from charity_update_list()'), 1);
select t.raises('a family member reads no due diligence documents', $$select * from dd_items('00000000-0000-0000-0000-00000000cc01')$$);
select t.raises('another giving family''s member is refused once the slot is full', $$select volunteer((select id from t.cg where kind = 'slot'), true)$$);
select t.as_user('bob');
select t.eq('the family''s advisor sees its gifts', t.n('select * from gift_list()'), 1);
select t.raises('delivery reads no due diligence documents', $$select * from dd_items('00000000-0000-0000-0000-00000000cc01')$$);
select t.eq('staff see the rota without names', t.n('select * from volunteer_rota() where volunteers is null'), 1);
select t.as_user('lawrence');
select t.eq('the Giving team sees every gift', t.n('select * from gift_list()'), 2);
select t.eq('... and was told about the document', t.n($$select * from notifications where title = 'Eastside Night Shelter provided a due diligence document'$$), 1);
select review_dd_item((select id from t.cg where kind = 'dd'), 'questions', 'Please add the auditor''s letter');
select t.eq('... and reviews it', t.n($$select * from dd_items('00000000-0000-0000-0000-00000000cc01') where status = 'questions'$$), 1);
select t.eq('staff list every charity', t.n($$select * from staff_charities() where name in ('Eastside Night Shelter', 'Other Charity')$$), 2);
select t.as_user('cef');
select t.eq('a partner sees no gifts', t.n('select * from gift_list()'), 0);
select t.eq('... no updates', t.n('select * from charity_update_list()'), 0);
reset role;
insert into storage.objects (bucket_id, name) values ('charity', '00000000-0000-0000-0000-00000000cc01/accounts.pdf'), ('charity', '00000000-0000-0000-0000-00000000cc02/other.pdf');
set role authenticated;
select t.as_user('eastside');
select t.eq('the charity reads only its own files', t.n($$select * from storage.objects where bucket_id = 'charity'$$), 1);
select t.raises('... and uploads only into its own folder', $$insert into storage.objects (bucket_id, name) values ('charity', '00000000-0000-0000-0000-00000000cc02/x.pdf')$$);
select t.as_user('margaret');
select t.eq('a family member reads no charity files', t.n($$select * from storage.objects where bucket_id = 'charity'$$), 0);
select t.as_user('lawrence');
select t.eq('the Giving team reads charity files', t.n($$select * from storage.objects where bucket_id = 'charity'$$), 2);

-- Charity portal, phase 1 (0038): profile, approval, validity and reminders, messages, charity notifications
select t.as_user('eastside');
select t.eq('a gift recorded tells the charity, without the family', t.n($$select * from notifications where title = 'A family has made a gift or pledge through Entruvant' and family_id is null$$), 2);
select t.eq('... and the Giving team''s questions reach it', t.n($$select * from notifications where title = 'The Giving team has a question about a document'$$), 1);
select save_charity_profile(null, 'Beds and meals for people sleeping rough', '1234567', 'https://eastside.example.org', 'Homelessness', 'East London', 'Ruth Mensah', 'Ruth@Eastside.example.org');
select t.eq('the charity saves its profile', t.n($$select * from charity_profile(null) where registration = '1234567' and contact_email = 'ruth@eastside.example.org' and not approved$$), 1);
select t.raises('... with an https website only', $$select save_charity_profile(null, '', '', 'http://x.org', '', '', '', '')$$);
select t.raises('the profile table is closed to direct reads', 'select * from charity_profiles');
select t.raises('a charity cannot approve itself', $$select approve_charity('00000000-0000-0000-0000-00000000cc01', true)$$);
insert into t.cg select save_dd_item(null, 'safeguarding', 'Safeguarding policy', null, 'https://eastside.example.org/safeguarding', '', current_date + 10), 'dd2';
insert into t.cg select post_charity_message(null, 'When will you review our accounts?'), 'msg';
select t.eq('the charity reads its thread', t.n('select * from charity_thread(null) where mine and from_charity'), 1);
select t.as_user('margaret');
select t.eq('a donor family sees the public profile', t.n($$select * from charity_profile('00000000-0000-0000-0000-00000000cc01') where mission <> '' and contact_email = '' and contact_name = ''$$), 1);
select t.raises('... but not another charity''s', $$select * from charity_profile('00000000-0000-0000-0000-00000000cc02')$$);
select t.raises('a family member reads no charity messages', $$select * from charity_thread('00000000-0000-0000-0000-00000000cc01')$$);
select t.raises('... and edits no profile', $$select save_charity_profile('00000000-0000-0000-0000-00000000cc01', 'x', '', '', '', '', '', '')$$);
select t.as_user('cef');
select t.raises('a partner sees no charity profile', $$select * from charity_profile('00000000-0000-0000-0000-00000000cc01')$$);
select t.as_user('bob');
select t.eq('staff see the full profile', t.n($$select * from charity_profile('00000000-0000-0000-0000-00000000cc01') where contact_name = 'Ruth Mensah'$$), 1);
select t.raises('delivery reads no charity messages', $$select * from charity_thread('00000000-0000-0000-0000-00000000cc01')$$);
select t.raises('... and approves no charity', $$select approve_charity('00000000-0000-0000-0000-00000000cc01', true)$$);
select t.as_user('lawrence');
select t.eq('the Giving team is told of a charity''s message', t.n($$select * from notifications where title = 'New message from Eastside Night Shelter'$$), 1);
select post_charity_message('00000000-0000-0000-0000-00000000cc01', 'This week.');
select t.eq('... reads and answers the thread', t.n($$select * from charity_thread('00000000-0000-0000-0000-00000000cc01')$$), 2);
select approve_charity('00000000-0000-0000-0000-00000000cc01', true);
select t.eq('... approves the charity', t.n($$select * from staff_charities() where name = 'Eastside Night Shelter' and approved and not awaiting_reply$$), 1);
select t.raises('reminders are run by the server only', 'select dd_expiry_reminders()');
reset role;
select t.eq('the daily run reminds once for a document lapsing within thirty days', dd_expiry_reminders(), 1);
select t.eq('... and not again the next run', dd_expiry_reminders(), 0);
update charity_dd_items set expires_on = current_date - 1 where id = (select id from t.cg where kind = 'dd2');
select t.eq('... then once more when it lapses', dd_expiry_reminders(), 1);
set role authenticated;
select t.as_user('eastside');
select t.eq('the charity hears of the approval and the reply', t.n($$select * from notifications where title in ('Entruvant has approved your due diligence', 'New message from Entruvant')$$), 2);
select t.eq('... and both reminders', t.n($$select * from notifications where kind = 'due' and link = '/charity/documents'$$), 2);
select t.as_user('lawrence');
select t.eq('the Giving team gets the reminders too', t.n($$select * from notifications where title like 'Eastside Night Shelter: a due diligence document%'$$), 2);
select t.as_user('margaret');
select t.eq('a donor family sees the approval', t.n($$select * from charity_profile('00000000-0000-0000-0000-00000000cc01') where approved$$), 1);

-- Charity portal, phase 2 (0039): report requests, impact reports, in-person giving
select t.as_user('eastside');
select t.raises('a charity cannot ask itself for a report', $$select request_charity_report('00000000-0000-0000-0000-00000000cc01', 'Winter', current_date + 20, '')$$);
select t.as_user('bob');
select t.raises('delivery staff do not ask for reports', $$select request_charity_report('00000000-0000-0000-0000-00000000cc01', 'Winter', current_date + 20, '')$$);
select t.as_user('lawrence');
select t.raises('a report cannot be due in the past', $$select request_charity_report('00000000-0000-0000-0000-00000000cc01', 'Winter', current_date - 1, '')$$);
insert into t.cg select request_charity_report('00000000-0000-0000-0000-00000000cc01', 'Winter report', current_date + 5, 'Beds and meals, please'), 'req';
insert into t.cg select request_charity_report('00000000-0000-0000-0000-00000000cc01', 'Spring report', current_date, ''), 'req2';
select t.raises('request tables are closed to direct reads', 'select * from charity_report_requests');
select t.as_user('eastside');
select t.eq('the charity is told a report is wanted', t.n($$select * from notifications where title = 'Entruvant has asked for an impact report'$$), 2);
select t.eq('... and sees its requests', t.n('select * from report_requests(null) where report_id is null'), 2);
select t.raises('reports are outcomes, not money', $$select post_charity_report(null, 'X', '', 'Summary', '[{"label": "Raised", "value": "£40,000"}]', '')$$);
select t.raises('... each outcome needs a label and a value', $$select post_charity_report(null, 'X', '', 'Summary', '[{"label": "Beds"}]', '')$$);
insert into t.cg select post_charity_report((select id from t.cg where kind = 'req'), 'Winter report', 'Dec 2026', 'Forty beds opened.', '[{"label": "Beds", "value": "40"}, {"label": "Meals", "value": "1,200"}]', ''), 'rep';
select t.raises('... and only one report per request', $$select post_charity_report((select id from t.cg where kind = 'req'), 'Again', '', 'x', '[]', '')$$);
select t.eq('the request shows as answered', t.n('select * from report_requests(null) where report_id is not null'), 1);
select t.as_user('margaret');
select t.eq('a donor family is told of the report', t.n($$select * from notifications where title = 'An impact report from a charity you give to'$$), 1);
select t.eq('... and reads it', t.n($$select * from charity_report_list() where outcomes @> '[{"label": "Beds"}]'$$), 1);
select t.raises('a family reads no report requests', 'select * from report_requests(null)');
select t.as_user('cef');
select t.eq('a partner reads no reports', t.n('select * from charity_report_list()'), 0);
select t.as_user('lawrence');
select t.eq('the Giving team is told of the report', t.n($$select * from notifications where title = 'Eastside Night Shelter sent an impact report'$$), 1);
select t.raises('... and cannot delete an answered request', $$select delete_report_request((select id from t.cg where kind = 'req'))$$);

select t.as_user('cef');
select t.raises('a partner cannot ask to give in person', $$select request_visit('00000000-0000-0000-0000-00000000cc01', 'visit', array[current_date + 10], array['00000000-0000-0000-0000-0000000000d1'::uuid], '', true, false)$$);
select t.as_user('margaret');
select t.raises('giving in person needs the family''s agreement to be known', $$select request_visit('00000000-0000-0000-0000-00000000cc01', 'visit', array[current_date + 10], array['00000000-0000-0000-0000-0000000000a1'::uuid], '', false, false)$$);
select t.raises('... only people from the family can come', $$select request_visit('00000000-0000-0000-0000-00000000cc01', 'visit', array[current_date + 10], array['00000000-0000-0000-0000-0000000000c1'::uuid], '', true, false)$$);
select t.raises('... only to a charity the family gives to', $$select request_visit('00000000-0000-0000-0000-00000000cc02', 'visit', array[current_date + 10], array['00000000-0000-0000-0000-0000000000a1'::uuid], '', true, false)$$);
insert into t.cg select request_visit('00000000-0000-0000-0000-00000000cc01', 'handover', array[current_date + 10, current_date + 12], array['00000000-0000-0000-0000-0000000000a1'::uuid, '00000000-0000-0000-0000-0000000000a2'::uuid], 'Step-free access', true, false), 'visit';
select t.raises('the visits table is closed to direct reads', 'select * from giving_visits');
select t.eq('the family sees its request', t.n($$select * from visit_list() where status = 'requested' and attendees = '{"David Lau","Margaret Lau"}'$$), 1);
select t.as_user('eastside');
select t.eq('the charity sees nothing until the Giving team sends it', t.n('select * from visit_list()'), 0);
select t.raises('... and cannot confirm it', $$select respond_visit((select id from t.cg where kind = 'visit'), true, now() + interval '10 days', 'Main hall', '', '')$$);
select t.as_user('peter');
select t.eq('another family sees nothing of it', t.n('select * from visit_list()'), 0);
select t.as_user('heath');
select t.eq('a staff member who is not the advisor or Giving sees nothing', t.n('select * from visit_list()'), 0);
select t.as_user('bob');
select t.eq('the family''s advisor sees it and was told', t.n('select * from visit_list()') + t.n($$select * from notifications where title = 'Margaret Lau asked to give in person'$$), 2);
select t.raises('... but does not send it to the charity', $$select send_visit_to_charity((select id from t.cg where kind = 'visit'), '')$$);
select t.as_user('lawrence');
select t.eq('the Giving team was told', t.n($$select * from notifications where title = 'Margaret Lau asked to give in person'$$), 1);
select send_visit_to_charity((select id from t.cg where kind = 'visit'), 'A quiet handover, please');
select t.as_user('eastside');
select t.eq('the charity now sees the family, who is coming and that photographs are not allowed', t.n($$select * from visit_list() where family_name = 'The Lau family' and family_id is null and not photos_ok and cardinality(attendees) = 2$$), 1);
select t.eq('... and was told', t.n($$select * from notifications where title = 'A family would like to give in person'$$), 1);
select t.raises('a confirmation needs a future time', $$select respond_visit((select id from t.cg where kind = 'visit'), true, now() - interval '1 day', '', '', '')$$);
select respond_visit((select id from t.cg where kind = 'visit'), true, now() + interval '20 hours', 'Main hall', 'Ask for Ruth at reception', '');
select t.raises('... nor marked done before it happens', $$select complete_visit((select id from t.cg where kind = 'visit'))$$);
select t.as_user('david');
select t.eq('the people coming are told it is confirmed', t.n($$select * from notifications where title = 'Your visit to a charity is confirmed'$$), 1);
select t.eq('... and see where and when', t.n($$select * from visit_list() where status = 'confirmed' and place = 'Main hall' and arrival <> ''$$), 1);
reset role;
select t.eq('the daily run reminds of the visit and the report due soon', charity_daily_reminders(), 2);
update charity_report_requests set due_on = current_date - 1 where id = (select id from t.cg where kind = 'req2');
select t.eq('... then the overdue one, once', charity_daily_reminders(), 1);
select t.eq('... and nothing twice', charity_daily_reminders(), 0);
set role authenticated;
select t.as_user('margaret');
select t.eq('the family is reminded of the visit', t.n($$select * from notifications where title = 'Your visit to a charity is coming up'$$), 1);
select cancel_visit((select id from t.cg where kind = 'visit'));
select t.as_user('eastside');
select t.eq('the charity hears of the cancellation and both reminders', t.n($$select * from notifications where title in ('An in-person visit has been cancelled', 'An in-person visit is coming up', 'An impact report is overdue')$$), 3);
select t.raises('a cancelled visit cannot be confirmed again', $$select respond_visit((select id from t.cg where kind = 'visit'), true, now() + interval '2 days', '', '', '')$$);

reset role;
-- The daily changelog email (0040): closed to everyone signed in
insert into changelog_releases (release_date, title, changes) values (current_date, 'A release', '[{"audience":"team","text":"x"}]');
insert into changelog_recipients (email) values ('team@example.org');
set role authenticated;
select t.as_user('heath');
select t.raises('staff cannot read the changelog email queue', 'select * from changelog_releases');
select t.raises('staff cannot read the recipients', 'select * from changelog_recipients');
select t.raises('staff cannot add a recipient', $$insert into changelog_recipients (email) values ('x@example.org')$$);
select t.as_user('margaret');
select t.raises('a family cannot read the queue', 'select * from changelog_releases');
reset role;
select t.eq('visitors and signed-in users hold no rights on either table', (select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and table_name in ('changelog_releases', 'changelog_recipients') and grantee in ('anon', 'authenticated')), 0);
select t.eq('the server function may read both tables and mark a release sent (emailed_at only), and nothing more',
  case when (select string_agg(table_name || ':' || privilege_type, ',' order by table_name, privilege_type) from information_schema.role_table_grants
   where table_schema = 'public' and table_name in ('changelog_releases', 'changelog_recipients') and grantee = 'service_role'
   and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')) = 'changelog_recipients:SELECT,changelog_releases:SELECT' and
   (select string_agg(column_name, ',') from information_schema.column_privileges
   where table_name = 'changelog_releases' and grantee = 'service_role' and privilege_type = 'UPDATE') = 'emailed_at' and
   has_table_privilege('service_role', 'changelog_releases', 'SELECT')
  then 1 else 0 end, 1);
delete from changelog_releases; delete from changelog_recipients;
-- Academy monthly connections (0042): the participant, their family's advisor and whoever runs it; nobody else
set role authenticated;
select t.as_user('heath');
select t.raises('another family''s advisor cannot schedule connections', $$select schedule_connections('00000000-0000-0000-0000-0000000000a1', now() + interval '2 days')$$);
select t.as_user('bob');
select t.raises('a connection is run by the Entruvant team', $$select schedule_connections('00000000-0000-0000-0000-0000000000a1', now() + interval '2 days', 60, '', '', '00000000-0000-0000-0000-0000000000d1')$$);
select t.raises('no more than a year at a time', $$select schedule_connections('00000000-0000-0000-0000-0000000000a1', now() + interval '2 days', 60, '', '', null, 13)$$);
select t.eq('the family''s advisor schedules a year for one participant, run by a colleague',
  schedule_connections('00000000-0000-0000-0000-0000000000a1', now() + interval '2 days', 60, 'The library', '', '00000000-0000-0000-0000-0000000000b2', 3)::bigint, 3);
select t.raises('nobody signed in reads the table directly', 'select * from academy_connections');
select t.as_user('margaret');
select t.eq('the participant sees their connections', jsonb_array_length(my_connections())::bigint, 3);
select t.eq('and hears they are scheduled', t.n($$select * from notifications where kind = 'academy' and title = 'Your monthly connections are scheduled for the year'$$), 1);
select t.raises('the participant cannot read the table directly', 'select * from academy_connections');
select t.eq('a participant sees no staff list', jsonb_array_length(staff_connections())::bigint, 0);
select t.as_user('david');
select t.eq('others in the family see none of them', jsonb_array_length(my_connections())::bigint, 0);
create temp table t_conn as select null::uuid id;
reset role;
truncate t_conn; insert into t_conn select id from academy_connections order by starts_at limit 1;
grant select on t_conn to authenticated;
set role authenticated;
select t.as_user('david');
select t.raises('another family member cannot prepare for it', $$select save_connection_prep((select id from t_conn), 'x', 'y', 'z')$$);
select t.as_user('heath');
select t.eq('another advisor sees none', jsonb_array_length(staff_connections())::bigint, 0);
select t.raises('or changes one', $$select update_connection((select id from t_conn), '{"place":"x"}')$$);
select t.as_user('cef');
select t.eq('a partner sees none', jsonb_array_length(staff_connections())::bigint, 0);
select t.as_user('eastside');
select t.eq('a charity sees none', jsonb_array_length(staff_connections())::bigint, 0);
select t.as_user('lawrence');
select t.eq('whoever runs it sees them', jsonb_array_length(staff_connections())::bigint, 3);
select t.as_user('margaret');
select save_connection_prep((select id from t_conn), 'Wrote the letter', 'The trust deed', 'Talking to my brother');
select t.as_user('lawrence');
select t.eq('whoever runs it hears the participant has prepared', t.n($$select * from notifications where kind = 'academy' and title like '%has prepared%'$$), 1);
select t.eq('and reads the preparation', (select count(*) from jsonb_array_elements(staff_connections()) e where e ->> 'prep_stalled' = 'The trust deed'), 1);
select t.raises('a connection in the future cannot be recorded', $$select record_connection((select id from t_conn), '{"status":"held"}')$$);
select t.raises('held or missed only goes through recording', $$select update_connection((select id from t_conn), '{"status":"held"}')$$);
select update_connection((select id from t_conn), jsonb_build_object('starts_at', now() - interval '1 hour', 'agenda', '["Actions", "  ", "The Mantle"]'::jsonb));
select t.eq('the agenda keeps its real lines', (select count(*) from jsonb_array_elements(staff_connections()) e where jsonb_array_length(e -> 'agenda') = 2), 1);
select record_connection((select id from t_conn), '{"status":"held","progress":"some_progress","shared_notes":"Good month","private_notes":"Watch the brother","next_steps":"Call the lawyer","development":"Coaching"}');
select t.as_user('bob');
select t.eq('the family''s advisor reads the private notes', (select count(*) from jsonb_array_elements(staff_connections('00000000-0000-0000-0000-00000000f001')) e where e ->> 'private_notes' = 'Watch the brother'), 1);
select t.as_user('margaret');
select t.eq('the participant hears notes are ready and that it moved', t.n($$select * from notifications where kind = 'academy' and title in ('Notes from your monthly connection are ready', 'Your monthly connection has moved')$$), 2);
select t.eq('the participant reads the notes written for them', (select count(*) from jsonb_array_elements(my_connections()) e where e ->> 'shared_notes' = 'Good month' and e ->> 'progress' = 'some_progress'), 1);
select t.eq('but never the private notes', (select count(*) from jsonb_array_elements(my_connections()) e where e ? 'private_notes' or e::text like '%Watch the brother%'), 0);
select t.raises('nor prepares for one already held', $$select save_connection_prep((select id from t_conn), 'a', 'b', 'c')$$);
select t.as_user('bob');
select update_connection((select (e ->> 'id')::uuid from jsonb_array_elements(staff_connections()) e order by e ->> 'starts_at' desc limit 1), '{"status":"cancelled"}');
select t.as_user('margaret');
select t.eq('a cancelled connection leaves the participant''s list', jsonb_array_length(my_connections())::bigint, 2);
reset role;
select t.eq('the day before, participant and runner are reminded once', run_connection_reminders((select (starts_at at time zone 'utc')::date - 1 from academy_connections where status = 'scheduled' order by starts_at limit 1))::bigint, 1);
select t.eq('and only once', run_connection_reminders((select (starts_at at time zone 'utc')::date - 1 from academy_connections where status = 'scheduled' order by starts_at limit 1))::bigint, 0);
select t.eq('visitors and signed-in users hold no rights on the table', (select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'academy_connections' and grantee in ('anon', 'authenticated')), 0);
select t.eq('visitors cannot call any of it', (case when has_function_privilege('anon', 'my_connections()', 'execute') or has_function_privilege('anon', 'staff_connections(uuid)', 'execute')
  or has_function_privilege('authenticated', 'run_connection_reminders(date)', 'execute') then 1 else 0 end)::bigint, 0);
delete from academy_connections; drop table t_conn;

-- The assistant's log (0043): closed to everyone signed in; the team sees counts only, Ops only
reset role;
insert into assistant_log (user_id, role, family_id, question, answer, tools) values
 ('00000000-0000-0000-0000-0000000000a1', 'family', '00000000-0000-0000-0000-00000000f001', 'What is next?', 'Private worry', '{my_tasks}');
set role authenticated;
select t.as_user('margaret');
select t.raises('a family member cannot read the log, even their own', 'select * from assistant_log');
select t.raises('or write to it', $$insert into assistant_log (role) values ('family')$$);
select t.as_user('bob');
select t.raises('staff cannot read the log', 'select * from assistant_log');
select t.eq('only Ops see usage counts', jsonb_array_length(assistant_usage())::bigint, 0);
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select t.as_user('heath');
select t.eq('Ops see one day of counts', jsonb_array_length(assistant_usage())::bigint, 1);
select t.eq('and never what was asked or answered', (case when assistant_usage()::text like '%Private worry%' or assistant_usage()::text like '%What is next%' then 1 else 0 end)::bigint, 0);
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';
select t.eq('visitors and signed-in users hold no rights on the log', (select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'assistant_log' and grantee in ('anon', 'authenticated')), 0);
select t.eq('the server function may read and add rows, never change or delete them',
  case when (select string_agg(privilege_type, ',' order by privilege_type) from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'assistant_log' and grantee = 'service_role' and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')) = 'INSERT,SELECT' then 1 else 0 end, 1);
delete from assistant_log;

-- Specialists listing rules (0044): a firm is shown only when what the page says about it is true
reset role;
delete from notifications;
set role authenticated;
select t.as_akash();
insert into t.spec select save_specialist(null, 'Unstated Ltd', 'tax', '', '{}', '', '', null, current_date - 30, true), 'unstated';
insert into t.spec select save_specialist(null, 'Unchecked Ltd', 'tax', '', '{}', '', '', '', null, true), 'unchecked';
insert into t.spec select save_specialist(null, 'Due Ltd', 'tax', '', '{}', '', '', '', current_date - 400, true), 'due';
insert into t.spec select save_specialist(null, 'Stale Ltd', 'tax', '', '{}', '', '', '', current_date - 600, true), 'stale';
select t.raises('a check date in the future is refused', $$select save_specialist(null, 'X', 'tax', '', '{}', '', '', '', current_date + 1, true)$$);
select t.eq('staff still see every firm', t.n($$select * from specialist_directory() where name like '%Ltd'$$), 4);
select t.as_user('margaret');
select t.eq('a relationship not yet stated hides the firm', t.n($$select * from specialist_directory() where name = 'Unstated Ltd'$$), 0);
select t.eq('a firm never checked is hidden', t.n($$select * from specialist_directory() where name = 'Unchecked Ltd'$$), 0);
select t.eq('a check over 18 months old hides the firm', t.n($$select * from specialist_directory() where name = 'Stale Ltd'$$), 0);
select t.eq('a check 12 to 18 months old is still shown', t.n($$select * from specialist_directory() where name = 'Due Ltd'$$), 1);
select t.raises('a hidden firm cannot be asked for', $$select request_specialist((select id from t.spec where kind = 'stale'), 'Tax', false, '')$$);
reset role;
select t.eq('the Monday reminder counts the firms needing a check', run_specialist_recheck(), 4);
select t.eq('... and tells Ops how many, not which', (select count(*)::int from notifications n join profiles p on p.id = n.user_id
  where p.team_role = 'ops' and n.title = '4 trusted partners need checking' and n.link = '/advisor/specialists'), (select count(*)::int from profiles where team_role = 'ops' and status = 'active' and role = 'advisor'));
select t.eq('... and nobody else', (select count(*)::int from notifications n join profiles p on p.id = n.user_id where n.title like '%trusted partner%' and p.team_role is distinct from 'ops'), 0);
set role authenticated;
select t.as_akash();
select save_specialist((select id from t.spec where kind = 'stale'), 'Stale Ltd', 'tax', '', '{}', '', '', '', current_date, true);
select t.as_user('margaret');
select t.eq('checked again, it is shown again', t.n($$select * from specialist_directory() where name = 'Stale Ltd'$$), 1);
reset role;

-- Management dashboard (0045): stage history, counts only, names only to those who can open the family
reset role;
select t.eq('every family starts with its current stage on record', (select count(*)::int from families f where exists (select 1 from family_stages s where s.family_id = f.id and s.stage = f.stage)), (select count(*)::int from families));
update family_stages set from_at = now() - interval '100 days' where family_id = '00000000-0000-0000-0000-00000000f002';
create table t.fam_count as select count(*) n from families where name not like 'TEST %';
grant select on t.fam_count to authenticated;
set role authenticated;
select t.raises('the stage history is closed to direct reads', 'select * from family_stages');
select t.as_user('margaret');
select t.raises('families do not see the dashboard', 'select team_dashboard()');
select t.as_user('cef');
select t.raises('nor do partners', 'select team_dashboard()');
select t.as_user('bob', 'aal1');
select t.raises('nor the team without two-step', 'select team_dashboard()');
select t.as_user('bob');
select t.eq('the team sees how many families there are', (team_dashboard()->>'families')::bigint, (select n from t.fam_count));
select t.eq('... and a family long in its stage is flagged', jsonb_array_length(team_dashboard()->'needsAttention'), 1);
select t.eq('... without its name, to someone who cannot open it', t.n($$select 1 from jsonb_array_elements(team_dashboard()->'needsAttention') e where e->>'name' is null and e->>'stage' = 'snapshot'$$), 1);
select t.eq('hours are for Ops only', t.n($$select 1 where team_dashboard()->'hours' = 'null'::jsonb$$), 1);
select t.as_user('heath');
select t.eq('the family''s own advisor sees its name', t.n($$select 1 from jsonb_array_elements(team_dashboard()->'needsAttention') e where e->>'name' = 'The Okafor family'$$), 1);
select t.as_akash();
select t.eq('an eight-week trend, oldest first', jsonb_array_length(team_dashboard()->'weeks'), 8);
select t.eq('... ending this week', ((team_dashboard()->'weeks'->7->>'week')::date = date_trunc('week', now())::date)::int, 1);
select t.eq('Ops sees hours', t.n($$select 1 where jsonb_typeof(team_dashboard()->'hours') = 'object'$$), 1);
select t.eq('stages are listed in journey order', ((team_dashboard()->'stages'->0->>'stage') = 'snapshot')::int, 1);
reset role;
update families set stage = 'discovery' where id = '00000000-0000-0000-0000-00000000f002';
select t.eq('a move is recorded', t.n($$select 1 from family_stages where family_id = '00000000-0000-0000-0000-00000000f002' and stage = 'discovery' and from_at > now() - interval '1 minute'$$), 1);
set role authenticated;
select t.as_akash();
select t.eq('... counted as a move this week', ((team_dashboard()->>'movedThisWeek')::bigint >= 1)::int, 1);
select t.eq('... and the family no longer needs attention', jsonb_array_length(team_dashboard()->'needsAttention'), 0);
reset role;
update families set stage = 'snapshot' where id = '00000000-0000-0000-0000-00000000f002';

-- Task emails only when ticked (0047)
reset role;
delete from notifications;
set role authenticated;
select t.as_user('bob');
insert into tasks (family_id, assignee_id, title, created_by) values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Quiet task', auth.uid());
insert into tasks (family_id, assignee_id, title, created_by, email_assignee) values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Emailed task', auth.uid(), true);
insert into tasks (family_id, title, created_by, visibility, email_assignee) values ('00000000-0000-0000-0000-00000000f001', 'Whole family emailed', auth.uid(), 'family', true);
insert into tasks (assignee_id, title, created_by, visibility, email_assignee) values ('00000000-0000-0000-0000-0000000000b1', 'Team task emailed', auth.uid(), 'team', true);
select t.as_user('margaret');
insert into tasks (family_id, assignee_id, title, created_by, email_assignee) values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Margaret asks for an email', auth.uid(), true);
reset role;
select t.eq('every task still reaches the bell', (select count(*)::int from notifications where title like '%Quiet task' or title like '%Emailed task'), 2);
select t.eq('an unticked task is left out of the email', (select count(*)::int from notifications where title like '%Quiet task' and email = 'none' and emailed_at is not null), 1);
select t.eq('a ticked task is emailed at the next run', (select count(*)::int from notifications where title like '%: Emailed task' and email = 'now' and emailed_at is null), 1);
select t.eq('... to every member for a whole-family task', (select count(*)::int from notifications where title like '%Whole family emailed' and email = 'now'), (select count(*)::int from profiles where family_id = '00000000-0000-0000-0000-00000000f001' and role = 'family' and status = 'active'));
select t.eq('... and between the team', (select count(*)::int from notifications where title like '%Team task emailed' and email = 'now' and user_id = '00000000-0000-0000-0000-0000000000b1'), 1);
select t.eq('only the team can ask for the email', (select count(*)::int from notifications where title like '%Margaret asks%' and email = 'now'), 0);
select t.eq('other notifications are unchanged', (select count(*)::int from notifications where kind <> 'task' and email <> 'digest'), 0);
delete from notifications;
delete from tasks where title in ('Quiet task', 'Emailed task', 'Whole family emailed', 'Team task emailed', 'Margaret asks for an email');

-- Trusted-partner areas (0048)
set role authenticated;
select t.as_akash();
select t.eq('a new area can be used', t.n($$select save_specialist(null, 'Area Test Ltd', 'faith_investing', '', '{}', '', '', '', current_date, true)$$), 1);
select t.raises('an unknown area is refused', $$select save_specialist(null, 'Bad Area Ltd', 'astrology', '', '{}', '', '', '', current_date, true)$$);
reset role;
delete from specialists where name = 'Area Test Ltd';

-- Forms (0049): written by the team, sent to chosen members, answers private to the person and their advisor
create table t.frm (k text, id uuid);
grant all on t.frm to authenticated;
set role authenticated;
select t.as_user('margaret');
select t.raises('families cannot write forms', $$select save_form(null, 'Mine', '', '[{"kind":"short","label":"Q"}]')$$);
select t.as_user('bob', 'aal1');
select t.raises('nor the team without two-step', $$select save_form(null, 'X', '', '[{"kind":"short","label":"Q"}]')$$);
select t.as_user('bob');
select t.raises('a form needs a question', $$select save_form(null, 'Empty', '', '[]')$$);
select t.raises('a choice needs two options', $$select save_form(null, 'Bad', '', '[{"kind":"choice","label":"Pick","options":["Only"]}]')$$);
insert into t.frm select 'form', save_form(null, 'Before Cornerstone', 'A few questions before the weekend.',
  '[{"id":"diet","kind":"short","label":"Any dietary needs?","required":true},{"id":"hope","kind":"long","label":"What do you hope for?"},
    {"id":"room","kind":"choice","label":"Room","options":["Twin","Double"]},{"id":"acts","kind":"multi","label":"Activities","options":["Walk","Sail","Rest"]},
    {"id":"ready","kind":"scale","label":"How ready do you feel?"},{"id":"first","kind":"yesno","label":"First time?"},{"id":"weird","kind":"hack","label":"Unknown kind"}]');
select t.eq('an unknown question kind is kept as a short answer', (select count(*)::int from jsonb_array_elements(staff_forms()) f, jsonb_array_elements(f -> 'questions') q where (f ->> 'id')::uuid = (select id from t.frm where k = 'form') and q ->> 'kind' = 'short'), 2);
select t.as_user('heath');
select t.raises('only the family''s advisor (or Ops) sends to a family', $$select send_form((select id from t.frm where k = 'form'), '00000000-0000-0000-0000-00000000f001', null, null, '')$$);
select t.as_user('bob');
select t.raises('a due date cannot be in the past', $$select send_form((select id from t.frm where k = 'form'), '00000000-0000-0000-0000-00000000f001', null, current_date - 1, '')$$);
select t.raises('only members of that family can be chosen', $$select send_form((select id from t.frm where k = 'form'), '00000000-0000-0000-0000-00000000f001', array['00000000-0000-0000-0000-0000000000c1']::uuid[], null, '')$$);
insert into t.frm select 'send', send_form((select id from t.frm where k = 'form'), '00000000-0000-0000-0000-00000000f001', array['00000000-0000-0000-0000-0000000000a1']::uuid[], current_date + 7, 'Thank you', false);
select save_form((select id from t.frm where k = 'form'), 'Renamed later', '', '[{"id":"x","kind":"short","label":"New"}]');
reset role;
select t.eq('sent to the chosen member only', (select count(*)::int from form_answers where send_id = (select id from t.frm where k = 'send')), 1);
select t.eq('... who is told in the portal, without an email', (select count(*)::int from notifications where kind = 'form' and user_id = '00000000-0000-0000-0000-0000000000a1' and email = 'none'), 1);
set role authenticated;
select t.raises('the tables are closed', 'select * from form_answers');
select t.as_user('david');
select t.eq('a member not chosen does not see it', jsonb_array_length(my_forms()), 0);
select t.raises('... or answer it', $$select save_form_answers((select id from t.frm where k = 'send'), '{"diet":"None"}', false)$$);
select t.as_user('margaret');
select t.eq('the chosen member sees it', jsonb_array_length(my_forms()), 1);
select t.eq('... as it was sent, not as edited later', ((my_forms() -> 0 ->> 'title') = 'Before Cornerstone')::int, 1);
select save_form_answers((select id from t.frm where k = 'send'), '{"hope":"Time together","room":"Suite","acts":["Walk","Fly"],"ready":11,"first":true,"extra":"x"}', false);
select t.eq('saving keeps only valid answers to questions on the form', (select count(*)::int from jsonb_object_keys(my_forms() -> 0 -> 'answers')), 3);
select t.raises('a required question must be answered to send', $$select save_form_answers((select id from t.frm where k = 'send'), '{"hope":"Time together"}', true)$$);
select t.as_user('bob');
select t.eq('the advisor sees progress', ((form_sends_for('00000000-0000-0000-0000-00000000f001') -> 0 -> 'recipients' -> 0 ->> 'status') = 'started')::int, 1);
select t.eq('... but not answers before they are sent', t.n($$select 1 where form_sends_for('00000000-0000-0000-0000-00000000f001', null, true) -> 0 -> 'recipients' -> 0 -> 'answers' = 'null'::jsonb$$), 1);
select t.as_user('margaret');
select save_form_answers((select id from t.frm where k = 'send'), '{"diet":"No shellfish","hope":"Time together","first":true}', true);
select t.raises('answers cannot be changed once sent', $$select save_form_answers((select id from t.frm where k = 'send'), '{"diet":"Anything"}', false)$$);
select t.as_user('heath');
select t.eq('another advisor does not see the family''s forms', jsonb_array_length(form_sends_for('00000000-0000-0000-0000-00000000f001', null, true)), 0);
select t.as_user('bob');
select t.eq('the advisor reads the sent answers', ((form_sends_for(null, (select id from t.frm where k = 'send'), true) -> 0 -> 'recipients' -> 0 -> 'answers' ->> 'diet') = 'No shellfish')::int, 1);
select t.eq('... and is told they arrived', t.n($$select 1 from notifications where kind = 'form' and title like 'Margaret Lau has answered%'$$), 1);
reset role;
select t.eq('... and opening them is in the family''s access log', (select count(*)::int from audit_events where action = 'viewed_answers' and target = 'Form: Before Cornerstone' and target_id = (select id from t.frm where k = 'send')), 1);
set role authenticated;
select t.as_user('margaret');
select t.eq('my forms are in my download', jsonb_array_length(export_my_forms()), 1);
reset role;

-- Profiles for everyone (0050)
set role authenticated;
select t.as_user('bob');
select save_my_card('{"title":"Head of Delivery","about":"Here for the long road.","timezone":"Europe/London","phone":"+44 20 0000 0000","workingHours":"Mon to Thu, 9 to 5","location":"London","status":"Travelling","statusUntil":"2999-01-01"}');
select t.eq('a team member saves their card', ((profile_card('00000000-0000-0000-0000-0000000000b0') ->> 'title') = 'Head of Delivery')::int, 1);
select t.raises('an unknown time zone is refused', $$select save_my_card('{"timezone":"Mars/Olympus"}')$$);
select t.raises('a line over 280 characters is refused', $$select save_my_card(jsonb_build_object('about', repeat('x', 281)))$$);
select t.as_user('margaret');
select save_my_card('{"title":"Grandmother of five","about":"Learning to listen.","phone":"+44 7000 000000","location":"Hong Kong","timezone":"Asia/Hong_Kong","public":false}');
select t.eq('a family member sees their own advisor''s phone', ((profile_card('00000000-0000-0000-0000-0000000000b0') ->> 'phone') <> '')::int, 1);
select t.eq('... and their status while it lasts', ((profile_card('00000000-0000-0000-0000-0000000000b0') ->> 'status') = 'Travelling')::int, 1);
select t.as_user('peter');
select t.eq('another family sees a team member''s card, without the phone', ((profile_card('00000000-0000-0000-0000-0000000000b0') ->> 'phone') = '')::int, 1);
select t.raises('another family cannot see a private family member''s card', $$select profile_card('00000000-0000-0000-0000-0000000000a1')$$);
select t.as_user('david');
select t.eq('the same family sees a member''s phone', ((profile_card('00000000-0000-0000-0000-0000000000a1') ->> 'phone') <> '')::int, 1);
select t.eq('... but not whether they made it public', (profile_card('00000000-0000-0000-0000-0000000000a1') -> 'public' = 'null'::jsonb)::int, 1);
select t.as_user('margaret');
select save_my_card('{"title":"Grandmother of five","about":"Learning to listen.","phone":"+44 7000 000000","location":"Hong Kong","public":true}');
select t.as_user('peter');
select t.eq('a public profile shows to another family', ((profile_card('00000000-0000-0000-0000-0000000000a1') ->> 'about') = 'Learning to listen.')::int, 1);
select t.eq('... without phone, place or family name', ((profile_card('00000000-0000-0000-0000-0000000000a1') ->> 'phone') = '' and (profile_card('00000000-0000-0000-0000-0000000000a1') ->> 'location') = '' and profile_card('00000000-0000-0000-0000-0000000000a1') -> 'org' = 'null'::jsonb)::int, 1);
select t.as_user('cef');
select t.raises('a partner cannot see a family member''s card', $$select profile_card('00000000-0000-0000-0000-0000000000c1')$$);
select t.eq('a partner sees the team''s cards', ((profile_card('00000000-0000-0000-0000-0000000000b1') ->> 'name') = 'Heath Stone')::int, 1);
select t.as_user('eastside');
select t.raises('a charity cannot see a partner''s card', $$select profile_card('00000000-0000-0000-0000-0000000000d1')$$);
select t.as_user('heath');
select t.eq('the team sees a family member''s card with the family name', ((profile_card('00000000-0000-0000-0000-0000000000c1') ->> 'org') = 'The Okafor family')::int, 1);
select t.eq('the team sees how many families a colleague advises', ((profile_card('00000000-0000-0000-0000-0000000000b0') ->> 'advises')::int >= 1)::int, 1);
select t.as_user('margaret');
select t.eq('families do not see a team member''s workload', (profile_card('00000000-0000-0000-0000-0000000000b0') -> 'advises' = 'null'::jsonb)::int, 1);
select t.raises('a photograph outside your own folder is refused', $$select set_my_photo('00000000-0000-0000-0000-0000000000a2/x.jpg')$$);
select set_my_photo('00000000-0000-0000-0000-0000000000a1/p1.jpg');
select t.eq('your own photograph is saved', ((profile_card('00000000-0000-0000-0000-0000000000a1') ->> 'photoPath') = '00000000-0000-0000-0000-0000000000a1/p1.jpg')::int, 1);
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000a1/p1.jpg');
select t.raises('you cannot upload into someone else''s photograph folder',
  'insert into storage.objects (bucket_id, name) values (''avatars'', ''00000000-0000-0000-0000-0000000000a2/x.jpg'')');
select t.as_user('david');
select t.eq('the family can fetch the photograph', t.n($$select 1 from storage.objects where bucket_id = 'avatars'$$), 1);
select t.eq('... and list it with the others', t.n($$select * from people_photos(array['00000000-0000-0000-0000-0000000000a1'::uuid, '00000000-0000-0000-0000-0000000000b0'::uuid])$$), 1);
select t.as_user('eastside');
select t.eq('a charity cannot fetch a family member''s photograph', t.n($$select 1 from storage.objects where bucket_id = 'avatars'$$), 0);
select t.eq('... nor list it', t.n($$select * from people_photos(array['00000000-0000-0000-0000-0000000000a1'::uuid])$$), 0);
select t.as_user('margaret', 'aal1');
select t.raises('without the second step you cannot change your card', $$select save_my_card('{"title":"x"}')$$);
select t.as_user('margaret');
select t.eq('your card is in your download', ((export_my_profile() ->> 'title') = 'Grandmother of five')::int, 1);
reset role;

-- Time tracking (0051)
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1'; -- Heath acts as the Ops lead for these checks
set role authenticated;
select t.as_user('bob');
create temp table tt (k text, id uuid);
insert into tt select 'e1', save_time(null, jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'worked_on', current_date, 'hours', 2, 'note', 'Reading'));
select t.eq('a team member logs time for a family they advise', t.n($$select * from my_time(current_date, current_date)$$), 1);
insert into tt select 'e2', save_time(null, '{"internal":"admin","hours":1,"billable":true}'::jsonb);
select t.eq('time for the firm is never billable', (select (not billable)::int from my_time(current_date, current_date) where internal = 'admin'), 1);
select t.raises('nobody logs time for a family they do not look after', $$select save_time(null, jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f002', 'hours', 1))$$);
select t.raises('nobody logs time for someone else', $$select save_time(null, jsonb_build_object('internal', 'admin', 'hours', 1, 'user_id', '00000000-0000-0000-0000-0000000000b2'))$$);
select t.raises('more than the daily maximum is refused', $$select save_time(null, '{"internal":"admin","hours":10}'::jsonb)$$);
select t.raises('overtime is refused unless switched on', $$select save_time(null, '{"internal":"admin","hours":10,"overtime":true}'::jsonb)$$);
select t.raises('overlapping times are refused', $$select save_time(null, jsonb_build_object('internal', 'admin', 'started_at', now() - interval '3 hours', 'ended_at', now() - interval '2 hours')) from (select save_time(null, jsonb_build_object('internal', 'admin', 'started_at', now() - interval '150 minutes', 'ended_at', now() - interval '130 minutes'))) x$$);
select start_timer(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001'));
select t.eq('a timer runs', (my_timer() is not null)::int, 1);
select t.eq('stopping it saves at least a minute', (stop_timer() > 0)::int, 1);
select t.eq('... and it is gone', (my_timer() is null)::int, 1);
select set_day_hours(current_date - 1, null, 'training', null, 1.5);
select t.eq('a timesheet cell sets the day''s hours', (select hours * 10 from my_time(current_date - 1, current_date - 1) where internal = 'training')::bigint, 15);
select set_day_hours(current_date - 1, null, 'training', null, 0);
select t.eq('... and clearing it removes the entry', t.n($$select * from my_time(current_date - 1, current_date - 1) where internal = 'training'$$), 0);
select t.eq('your day lists what you did', (my_work_log(current_date) ? 'connections')::int, 1);
select submit_week(week_of(current_date));
select t.raises('a submitted week cannot be changed', $$select delete_time((select id from tt where k = 'e1'))$$);
select t.as_user('lawrence');
select t.raises('only the Ops lead approves timesheets', $$select decide_week('00000000-0000-0000-0000-0000000000b0', week_of(current_date), true)$$);
select t.eq('a colleague does not see your time', t.n($$select * from my_time(current_date, current_date, '00000000-0000-0000-0000-0000000000b0')$$), 0);
select t.eq('... nor your utilisation', t.n($$select * from utilisation(current_date - 7, current_date) where user_id = '00000000-0000-0000-0000-0000000000b0'$$), 0);
select t.as_user('heath');
select decide_week('00000000-0000-0000-0000-0000000000b0', week_of(current_date), false, 'Add notes to Tuesday');
select t.as_user('bob');
select t.eq('a returned week opens again', (select editable::int from my_time(current_date, current_date) where id = (select id from tt where k = 'e1')), 1);
select t.as_user('heath');
select t.eq('the Ops lead sees everyone''s utilisation', (select count(*) >= 2 from utilisation(current_date - 7, current_date))::int, 1);
select save_time_policy('{"lockMode":"weekly","lockGraceDays":0,"lockedBefore":"","maxHoursDay":12,"allowWeekends":true,"requireNote":false,"weekHours":37.5,"leaveDays":25,"utilisationTarget":70}');
select t.as_user('bob');
select t.raises('time before the lock is refused', $$select save_time(null, jsonb_build_object('internal', 'admin', 'hours', 1, 'worked_on', week_of(current_date) - 1))$$);
select t.raises('only the Ops lead sets the policy', $$select save_time_policy('{"lockMode":"none"}')$$);
insert into tt select 'off', request_time_off(jsonb_build_object('kind', 'holiday', 'starts', current_date + 30, 'ends', current_date + 34));
select t.eq('time off waits for approval', (select (status = 'requested')::int from time_off_list(current_date, current_date + 60) where id = (select id from tt where k = 'off')), 1);
select t.raises('overlapping time off is refused', $$select request_time_off(jsonb_build_object('kind', 'holiday', 'starts', current_date + 31))$$);
select t.as_user('heath');
select decide_time_off((select id from tt where k = 'off'), true);
select t.as_user('bob');
select t.eq('approved leave is shown to the team', (select (status = 'approved')::int from time_off_list(current_date, current_date + 60) where id = (select id from tt where k = 'off')), 1);
select t.eq('the leave balance is yours to see', (leave_balance() ? 'allowance')::int, 1);
insert into tt select 'bk', save_booking(null, jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'starts', current_date, 'ends', current_date + 60, 'hours_day', 2));
select t.eq('a booking shows in the forecast', (select (sum(booked) > 0)::int from utilisation_forecast(3)), 1);
select t.as_user('heath');
reset role;
update time_entries set worked_on = current_date where id = (select id from tt where k = 'e1');
set role authenticated;
select t.as_user('heath');
insert into tt select 'inv', create_invoice_draft('00000000-0000-0000-0000-00000000f001', current_date - 30, current_date);
select t.eq('a draft gathers the billable time', (select (hours > 0)::int from invoices_list() where id = (select id from tt where k = 'inv')), 1);
select invoice_entry((select id from tt where k = 'inv'), (select id from tt where k = 'e1'), false);
select t.eq('an entry can be taken out of a draft', (select (not included)::int from invoice_lines((select id from tt where k = 'inv')) where id = (select id from tt where k = 'e1')), 1);
select invoice_entry((select id from tt where k = 'inv'), (select id from tt where k = 'e1'), true);
select issue_invoice((select id from tt where k = 'inv'), 'INV-1001');
select t.as_user('bob');
select t.raises('invoiced time cannot be removed', $$select delete_time((select id from tt where k = 'e1'))$$);
select t.eq('nobody else sees invoices', t.n($$select * from invoices_list()$$), 0);
select t.eq('nobody else sees hours budgets', t.n($$select * from hours_budgets()$$), 0);
select t.as_user('margaret');
select t.eq('families see none of it', t.n($$select * from my_time(current_date - 30, current_date)$$) + t.n($$select * from time_off_list(current_date, current_date + 90)$$) + t.n($$select * from bookings_list(current_date, current_date + 90)$$), 0);
select t.raises('families cannot start a timer', $$select start_timer(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001'))$$);
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';

-- Ratings and feedback (0052)
reset role;
insert into documents (id, family_id, title, kind, status, author_id, body) values
 ('00000000-0000-0000-0000-00000000d0f0', '00000000-0000-0000-0000-00000000f001', 'Unfinished report', 'blueprint', 'draft', '00000000-0000-0000-0000-0000000000b0', 'x');
set role authenticated;
select t.as_user('margaret');
select t.raises('nobody reads the feedback table directly', 'select * from feedback');
select give_rating('course', '00000000-0000-0000-0000-00000000e001', 5, 'Loved it');
select give_rating('document', '00000000-0000-0000-0000-00000000d001', 2, 'Too long');
select give_rating('stage', 'snapshot', 4, '');
select give_rating('portal', '', 4, 'Easy to use');
select t.eq('a member sees their own ratings', jsonb_array_length(my_ratings()), 4);
select give_rating('course', '00000000-0000-0000-0000-00000000e001', 3, 'On reflection');
select t.eq('rating again replaces the earlier rating', (select count(*)::int from jsonb_array_elements(my_ratings()) x where x ->> 'kind' = 'course'), 1);
select t.eq('... with the new stars', (select (x ->> 'rating')::int from jsonb_array_elements(my_ratings()) x where x ->> 'kind' = 'course'), 3);
select t.raises('nobody rates a draft document', $$select give_rating('document', '00000000-0000-0000-0000-00000000d0f0', 5, '')$$);
select t.raises('nobody rates outside one to five', $$select give_rating('portal', '', 6, '')$$);
select t.raises('nobody rates a stage that does not exist', $$select give_rating('stage', 'nonsense', 3, '')$$);
select t.raises('a member cannot read the team view', $$select handle_feedback((select (x ->> 'id')::uuid from jsonb_array_elements(my_ratings()) x limit 1), 'closed', '')$$);
select t.eq('a member sees no one else''s feedback through the team view', jsonb_array_length(team_ratings()), 0);
select t.as_user('david');
select t.eq('another member of the family sees none of it', jsonb_array_length(my_ratings()) + jsonb_array_length(team_ratings()), 0);
select t.as_user('peter');
select t.raises('a member cannot rate another family''s document', $$select give_rating('document', '00000000-0000-0000-0000-00000000d001', 1, '')$$);
select give_rating('portal', '', 5, '');
select t.as_user('cef');
select t.raises('partners rate only the portal', $$select give_rating('stage', 'snapshot', 3, '')$$);
select give_rating('portal', '', 3, 'Partner view');
select t.as_user('bob');
select t.eq('an adviser reads their own families'' feedback only', jsonb_array_length(team_ratings()), 4);
insert into tt select 'fb', (x ->> 'id')::uuid from jsonb_array_elements(team_ratings()) x where x ->> 'kind' = 'document';
select handle_feedback((select id from tt where k = 'fb'), 'in_hand', 'Call Margaret');
select t.eq('... and handles it', (select count(*)::int from jsonb_array_elements(team_ratings()) x where x ->> 'status' = 'in_hand'), 1);
select t.as_user('heath');
select t.raises('another adviser cannot handle it', $$select handle_feedback((select id from tt where k = 'fb'), 'closed', '')$$);
select t.eq('... or read it', (select count(*)::int from jsonb_array_elements(team_ratings()) x where x ->> 'family_name' = 'The Lau family'), 0);
reset role;
select t.eq('Operations is told there is feedback, never what it says',
  (select count(*)::int from notifications n join profiles p on p.id = n.user_id where n.kind = 'feedback' and (p.team_role is distinct from 'ops' or n.title <> 'New feedback to read')), 0);
select t.eq('... and is told', (select (count(*) > 0)::int from notifications where kind = 'feedback'), 1);
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select t.as_user('heath');
select t.eq('Operations reads every piece of feedback, partners'' included', jsonb_array_length(team_ratings()), 6);
select handle_feedback((select id from tt where k = 'fb'), 'closed', 'Called');
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';

-- Ten areas over time (0053)
set role authenticated;
select t.as_user('margaret');
select t.eq('a member sees their own rating history', t.n('select * from rating_history'), 1);
insert into ratings (user_id, family_id, area, now_score, hope_score) values (auth.uid(), '00000000-0000-0000-0000-00000000f001', 'Faith', 4, 7);
select t.eq('saving a rating records a check-in', t.n('select * from rating_history'), 2);
update ratings set now_score = 7 where area = 'Family';
select t.eq('saving again the same day keeps one check-in', t.n($$select * from rating_history where area = 'Family'$$), 1);
select t.eq('... with the latest score', (select now_score from rating_history where area = 'Family'), 7);
select t.raises('nobody writes the history directly', $$insert into rating_history (user_id, family_id, area, now_score, hope_score) values (auth.uid(), '00000000-0000-0000-0000-00000000f001', 'Health', 9, 9)$$);
select t.raises('nobody can change the history', $$update rating_history set now_score = 1$$);
select t.raises('nobody can delete the history', $$delete from rating_history$$);
select t.eq('the history is in Download my information', jsonb_array_length(export_my_rating_history()), 2);
select t.as_user('david');
select t.eq('another member of the family sees none of it', t.n('select * from rating_history'), 0);
select t.eq('... nor in their own download', jsonb_array_length(export_my_rating_history()), 0);
select t.as_user('bob');
select t.eq('the family''s adviser sees their history', t.n('select * from rating_history'), 2);
select t.as_user('heath');
select t.eq('another adviser sees none', t.n('select * from rating_history'), 0);
select t.as_user('lawrence');
select t.eq('the Giving adviser sees none', t.n('select * from rating_history'), 0);
select t.as_user('cef');
select t.eq('a partner sees none', t.n('select * from rating_history'), 0);
reset role;

-- Sales time per prospect (0054)
set role authenticated;
select t.as_user('bob');
select save_time(null, '{"internal":"sales","hours":1,"deal_ref":"9001","deal_name":"Test deal","sales_step":"meeting","note":"First meeting"}'::jsonb);
select t.eq('sales time can name a deal and a step', (select count(*)::int from my_time(current_date, current_date) where deal_ref = '9001' and sales_step = 'meeting' and deal_name = 'Test deal'), 1);
select save_time(null, '{"internal":"admin","hours":0.5,"deal_ref":"9002","sales_step":"meeting"}'::jsonb);
select t.eq('a deal on other firm work is dropped', (select count(*)::int from my_time(current_date, current_date) where deal_ref = '9002'), 0);
select t.raises('a deal is a HubSpot id, nothing else', $$select save_time(null, '{"internal":"sales","hours":0.5,"deal_ref":"x; drop"}'::jsonb)$$);
select t.raises('an unknown introduction is refused', $$select save_time(null, jsonb_build_object('internal', 'sales', 'hours', 0.5, 'intro_id', gen_random_uuid()))$$);
select t.raises('an unknown step is refused', $$select save_time(null, '{"internal":"sales","hours":0.5,"sales_step":"golf"}'::jsonb)$$);
reset role; -- the whole run shares one clock: move the earlier test timer's minute out of the way
update time_entries set started_at = started_at - interval '4 hours', ended_at = ended_at - interval '4 hours' where source = 'timer' and user_id = '00000000-0000-0000-0000-0000000000b0';
set role authenticated;
select t.as_user('bob');
select start_timer('{"internal":"sales","deal_ref":"9001","deal_name":"Test deal","sales_step":"proposal"}'::jsonb);
select t.eq('the timer keeps the deal', (my_timer()->>'dealRef' = '9001')::int, 1);
select stop_timer();
select t.eq('... and saves it with the time', (select count(*)::int from my_time(current_date, current_date) where deal_ref = '9001' and source = 'timer' and sales_step = 'proposal'), 1);
select t.eq('sales time adds up per deal', (select (hours >= 1 and steps ? 'meeting' and steps ? 'proposal')::int from sales_time(current_date - 30, current_date) where deal_ref = '9001'), 1);
select t.eq('your export carries the deal', (select count(*)::int from jsonb_array_elements(export_my_time()->'entries') e where e->>'deal' = 'Test deal'), 2);
select t.as_user('lawrence');
select t.eq('a colleague does not see your sales time', t.n($$select * from sales_time(current_date - 30, current_date) where deal_ref = '9001'$$), 0);
select t.as_user('margaret');
select t.eq('a family member sees none', t.n($$select * from sales_time(current_date - 30, current_date)$$), 0);
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select t.as_user('heath');
select t.eq('the Ops lead sees everyone''s sales time', t.n($$select * from sales_time(current_date - 30, current_date) where deal_ref = '9001'$$), 1);
reset role;
update profiles set status = 'invited' where id = '00000000-0000-0000-0000-0000000000b2';
set role authenticated;
select t.as_user('heath');
select t.eq('a team member not yet signed in still counts in capacity', t.n($$select * from utilisation(current_date - 7, current_date) where user_id = '00000000-0000-0000-0000-0000000000b2'$$), 1);
reset role;
update profiles set status = 'active' where id = '00000000-0000-0000-0000-0000000000b2';
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';
select t.raises('sales fields are for sales time only', $$insert into time_entries (user_id, internal, worked_on, hours, billable, deal_ref) values ('00000000-0000-0000-0000-0000000000b0', 'admin', current_date, 1, false, '1')$$);

-- The Ops lead may add a task about any family (0055)
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select t.as_user('heath');
insert into tasks (family_id, title, created_by, visibility) values ('00000000-0000-0000-0000-00000000f002', 'Ops task for a family Heath does not advise', auth.uid(), 'family');
select t.eq('the Ops lead adds a task for any family', t.n($$select * from tasks where title = 'Ops task for a family Heath does not advise'$$), 1);
select t.as_user('bob');
select t.raises('an adviser cannot add a task for another adviser''s family', $$insert into tasks (family_id, title, created_by) values ('00000000-0000-0000-0000-00000000f002', 'x', auth.uid())$$);
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';

-- Expenses (0056)
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select t.as_user('bob');
insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000000b0/taxi.pdf');
select t.raises('a receipt goes only in your own folder', $$insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000000b1/x.pdf')$$);
select save_expense(null, '{"spent_on":"2026-12-01","category":"travel","description":"Taxi to the Lau family","amount":"42.5","family_id":"00000000-0000-0000-0000-00000000f001","receipt_path":"00000000-0000-0000-0000-0000000000b0/taxi.pdf","receipt_name":"taxi.pdf"}'::jsonb);
select save_expense(null, '{"spent_on":"2026-12-02","category":"meals","description":"Lunch, no receipt yet","amount":"18"}'::jsonb);
select t.eq('staff see their own claims', jsonb_array_length(my_expenses()), 2);
select t.raises('a claim cannot be charged to another adviser''s family', $$select save_expense(null, '{"spent_on":"2026-12-01","category":"travel","description":"x","amount":"1","family_id":"00000000-0000-0000-0000-00000000f002"}'::jsonb)$$);
select t.raises('a claim cannot be dated in the future', $$select save_expense(null, jsonb_build_object('spent_on', current_date + 1, 'category', 'travel', 'description', 'x', 'amount', 1))$$);
select t.raises('a claim needs an amount above nothing', $$select save_expense(null, '{"spent_on":"2026-12-01","category":"travel","description":"x","amount":"0"}'::jsonb)$$);
select t.raises('a receipt in someone else''s folder is refused', $$select save_expense(null, '{"spent_on":"2026-12-01","category":"travel","description":"x","amount":"1","receipt_path":"00000000-0000-0000-0000-0000000000b1/x.pdf"}'::jsonb)$$);
select t.raises('a claim with no receipt and no reason cannot be submitted', $$select submit_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e))$$);
select t.eq('the claim with a receipt is submitted', submit_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'receipt_path' is not null)), 1);
select t.raises('a submitted claim cannot be changed', $$select save_expense((select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'status' = 'submitted'), '{"spent_on":"2026-12-01","category":"travel","description":"x","amount":"999"}'::jsonb)$$);
select t.eq('... nor its receipt removed', t.changed($$delete from storage.objects where bucket_id = 'receipts' and name like '%taxi.pdf'$$), 0);
insert into storage.objects (bucket_id, name) values ('receipts', '00000000-0000-0000-0000-0000000000b0/spare.pdf');
select t.eq('a receipt on no submitted claim can be removed', t.changed($$delete from storage.objects where bucket_id = 'receipts' and name like '%spare.pdf'$$), 1);
select t.raises('staff other than Operations cannot review', $$select review_expense((select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'status' = 'submitted'), 'approve', '')$$);
select t.eq('... nor see the team''s claims', jsonb_array_length(team_expenses()), 0);
select t.as_user('lawrence');
select t.eq('a colleague sees none of your claims', jsonb_array_length(my_expenses()) + jsonb_array_length(team_expenses()), 0);
select t.eq('... nor your receipt', t.n($$select * from storage.objects where bucket_id = 'receipts'$$), 0);
select t.as_user('margaret');
select t.eq('the family it was charged to sees nothing', jsonb_array_length(my_expenses()) + jsonb_array_length(team_expenses()), 0);
select t.eq('... and no receipt', t.n($$select * from storage.objects where bucket_id = 'receipts'$$), 0);
select t.as_user('heath');
select t.eq('Operations sees submitted claims, never drafts', jsonb_array_length(team_expenses()), 1);
select t.eq('... and their receipts', t.n($$select * from storage.objects where bucket_id = 'receipts'$$), 1);
select t.raises('sending back needs a reason', $$select review_expense((select (e->>'id')::uuid from jsonb_array_elements(team_expenses()) e), 'return', '')$$);
select t.raises('an unapproved claim cannot be paid', $$select pay_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(team_expenses()) e), 'BACS')$$);
select review_expense((select (e->>'id')::uuid from jsonb_array_elements(team_expenses()) e), 'approve', '');
select t.eq('Operations approves it', (select count(*)::int from jsonb_array_elements(team_expenses()) e where e->>'status' = 'approved'), 1);
select t.eq('... and marks it paid', pay_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(team_expenses()) e), 'BACS 12 Dec'), 1);
select save_expense(null, '{"spent_on":"2026-12-03","category":"venue","description":"Room for a gathering","amount":"300","no_receipt_reason":"Invoice to follow"}'::jsonb);
select submit_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e));
select t.raises('Operations cannot approve their own claim', $$select review_expense((select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e), 'approve', '')$$);
select t.as_user('bob');
select t.eq('the claimant sees it paid, with the reference', (select count(*)::int from jsonb_array_elements(my_expenses()) e where e->>'status' = 'paid' and e->>'paid_ref' = 'BACS 12 Dec'), 1);
select t.eq('... and was told, without the amount', t.n($$select * from notifications where kind = 'expense' and title not like '%42%'$$), 2);
select t.eq('their export carries their claims', jsonb_array_length(export_my_expenses()), 2);
select delete_expense((select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'status' = 'draft'));
select t.raises('a paid claim cannot be deleted', $$select delete_expense((select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'status' = 'paid'))$$);
select t.raises('the table itself is closed', $$select * from expenses$$);
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';

-- Admin console, second part (0057): team roles, the expenses deputy, the overview and the log by date
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select t.as_user('bob');
select t.raises('only the Ops lead names a deputy', $$select admin_set_expenses_deputy('00000000-0000-0000-0000-0000000000b2', true)$$);
select t.raises('only the Ops lead sets team roles', $$select admin_set_team_role('00000000-0000-0000-0000-0000000000b0', 'ops')$$);
select t.raises('... or reads the overview', $$select admin_overview()$$);
select t.as_user('heath');
select t.raises('the Ops lead cannot be their own deputy', $$select admin_set_expenses_deputy('00000000-0000-0000-0000-0000000000b1', true)$$);
select t.raises('nobody takes away their own Ops role', $$select admin_set_team_role('00000000-0000-0000-0000-0000000000b1', 'sales')$$);
select admin_set_expenses_deputy('00000000-0000-0000-0000-0000000000b2', true);
select t.eq('the overview names the deputy', (admin_overview()->>'deputy' = (select name from profiles where id = '00000000-0000-0000-0000-0000000000b2'))::int, 1);
select t.eq('... and counts the Ops lead''s own claim waiting', (admin_overview()->>'ops_claims_waiting')::int, 1);
select t.eq('the people list shows the deputy and two-step', t.n($$select * from admin_people() where expenses_deputy and two_step is not null$$), 1);
select admin_set_team_role('00000000-0000-0000-0000-0000000000b0', 'giving');
select t.eq('the Ops lead sets a team role', t.n($$select * from admin_people() where id = '00000000-0000-0000-0000-0000000000b0' and team_role = 'giving'$$), 1);
select admin_set_team_role('00000000-0000-0000-0000-0000000000b0', 'delivery');
select t.eq('every change is in the log for the day', t.n($$select * from admin_audit_between(current_date, current_date) where action in ('named expenses deputy', 'changed team role')$$), 3);
select t.raises('the log is read a year at a time at most', $$select * from admin_audit_between(current_date - 800, current_date)$$);
select t.as_user('lawrence');
select t.eq('the deputy sees only the Ops lead''s claims', (select count(*)::int from jsonb_array_elements(team_expenses()) e where e->>'claimant_name' <> (select name from profiles where id = '00000000-0000-0000-0000-0000000000b1')), 0);
select t.eq('... the claim waiting', (select count(*)::int from jsonb_array_elements(team_expenses()) e where e->>'status' = 'submitted' and (e->>'can_decide')::boolean), 1);
select review_expense((select (e->>'id')::uuid from jsonb_array_elements(team_expenses()) e where e->>'status' = 'submitted'), 'approve', '');
select t.eq('the deputy approves the Ops lead''s claim and marks it paid', pay_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(team_expenses()) e where e->>'status' = 'approved'), 'BACS'), 1);
select save_expense(null, '{"spent_on":"2026-12-04","category":"meals","description":"Deputy lunch","amount":"20","no_receipt_reason":"Lost"}'::jsonb);
select submit_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'status' = 'draft'));
select t.eq('the deputy never sees their own claim to decide', (select count(*)::int from jsonb_array_elements(team_expenses()) e where e->>'description' = 'Deputy lunch'), 0);
select t.as_user('bob');
select t.eq('a colleague who is not the deputy sees none', jsonb_array_length(team_expenses()), 0);
select t.as_user('heath');
select admin_set_expenses_deputy('00000000-0000-0000-0000-0000000000b2', false);
select t.as_user('lawrence');
select t.eq('a former deputy sees nothing', jsonb_array_length(team_expenses()), 0);
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';

-- Finance (0058): money is for Operations; Sales sees the rate card and quotes; a family sees only a proposal sent to them by name.
reset role;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
update profiles set team_role = 'sales' where id = '00000000-0000-0000-0000-0000000000b0';
set role authenticated;
select t.as_user('heath');
select save_finance_settings('{"default_rate":"150","discount_needs_ops_over":"10","budget_warn_pct":"80"}'::jsonb);
select save_rate(null, '{"name":"Discovery","stage":"discovery","unit":"fixed","hours":"20","price":"9000"}'::jsonb);
select t.eq('Operations keeps the rate card', jsonb_array_length(rate_card_list()), 1);
select save_staff_cost('00000000-0000-0000-0000-0000000000b0', '{"cost_hour":"60","effective_from":"2026-01-01"}'::jsonb);
select t.eq('Operations reads the figures', (finance_data() ? 'costs')::int, 1);
select t.as_user('bob');
select t.eq('Sales reads the rate card', jsonb_array_length(rate_card_list()), 1);
select t.raises('Sales cannot change the rate card', $$select save_rate(null, '{"name":"x y","unit":"hour","price":"1"}'::jsonb)$$);
select t.eq('Sales never reads costs, budgets or profit', (finance_data() is null)::int, 1);
select t.eq('... nor budgets', jsonb_array_length(budgets_list()), 0);
select t.raises('Sales cannot set a cost rate', $$select save_staff_cost('00000000-0000-0000-0000-0000000000b0', '{"cost_hour":"1"}'::jsonb)$$);
select t.eq('Sales sees only the currency and the discount policy', (select count(*)::int from jsonb_object_keys(finance_settings_get())), 2);
select save_quote(null, '{"family_id":"00000000-0000-0000-0000-00000000f001","title":"Your journey","intro":"Dear family","discount_pct":"15",
  "lines":[{"stage":"discovery","item":"Discovery","billing":"fixed","hours":"20","fixed_amount":"9000"},{"stage":"cornerstone","item":"Cornerstone","billing":"tm","hours":"10","rate":"200"}]}'::jsonb);
select t.eq('a quote adds up, with its discount', (select (q->>'total')::numeric from jsonb_array_elements(quotes_list()) q)::bigint, 9350);
select t.raises('a discount above the policy needs Operations first', $$select send_quote((select (q->>'id')::uuid from jsonb_array_elements(quotes_list()) q), array['00000000-0000-0000-0000-0000000000a1'::uuid])$$);
select t.as_user('margaret');
select t.eq('a family sees no draft', jsonb_array_length(my_proposals()), 0);
select t.raises('a family cannot list quotes', $$select 1/(jsonb_array_length(quotes_list()))$$);
select t.raises('a family cannot read the figures', $$select 1/((finance_data() is not null)::int)$$);
select t.as_user('heath');
select approve_quote_discount((select (q->>'id')::uuid from jsonb_array_elements(quotes_list()) q));
select t.as_user('bob');
select t.raises('a proposal goes only to members of its family', $$select send_quote((select (q->>'id')::uuid from jsonb_array_elements(quotes_list()) q), array['00000000-0000-0000-0000-0000000000c1'::uuid])$$);
select set_config('t.qid', (select q->>'id' from jsonb_array_elements(quotes_list()) q), false);
select send_quote((select (q->>'id')::uuid from jsonb_array_elements(quotes_list()) q), array['00000000-0000-0000-0000-0000000000a1'::uuid]);
select t.as_user('margaret');
select t.eq('the member it was sent to reads it', jsonb_array_length(my_proposals()), 1);
select t.eq('... without the team''s notes on it', ((my_proposals()->0) ? 'deal_ref')::int + ((my_proposals()->0) ? 'max_discount')::int, 0);
select t.as_user('david');
select t.eq('another member of the family does not see it', jsonb_array_length(my_proposals()), 0);
select t.raises('... and cannot accept it', $$select decide_proposal(current_setting('t.qid')::uuid, true)$$);
select t.as_user('peter');
select t.eq('another family sees nothing', jsonb_array_length(my_proposals()), 0);
select t.as_user('margaret');
select decide_proposal((my_proposals()->0->>'id')::uuid, true);
select t.as_user('heath');
select t.eq('accepting sets up the plan', t.n($$select * from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item in ('Discovery', 'Cornerstone')$$), 2);
select t.eq('... and a budget for each stage', jsonb_array_length(budgets_list()), 2);
select t.eq('... at the agreed price', (select sum((b->>'amount')::numeric) from jsonb_array_elements(budgets_list()) b)::bigint, 9350);
select save_budget('00000000-0000-0000-0000-00000000f001', 'discovery', jsonb_build_object('hours', (select coalesce(sum(billable), 0) + 2 from team_hour_lines('00000000-0000-0000-0000-00000000f001') where stage = 'discovery'), 'amount', 9000, 'cap', true));
select t.as_user('bob');
reset role;
update families set advisor_id = '00000000-0000-0000-0000-0000000000b0' where id = '00000000-0000-0000-0000-00000000f001';
set role authenticated;
select t.as_user('bob');
select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'line_id', (select id from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Discovery'),
  'worked_on', current_date - 1, 'hours', 2, 'billable', true, 'note', 'Discovery prep'));
select t.raises('a capped budget stops more billable time', $$select log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'line_id', (select id from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Discovery'), 'worked_on', current_date - 1, 'hours', 1, 'billable', true, 'note', 'more'))$$);
select t.eq('... but not time logged as not billable', (log_time(jsonb_build_object('family_id', '00000000-0000-0000-0000-00000000f001', 'line_id', (select id from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Discovery'), 'worked_on', current_date - 1, 'hours', 1, 'billable', false, 'note', 'more')) is not null)::int, 1);
select t.as_user('heath');
select t.eq('Operations is told once a budget is nearly used', t.n($$select * from notifications where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'finance' and title = 'A family budget is nearly used'$$), 1);
select save_finance_settings('{"invoice_approved_time_only":true}'::jsonb);
select t.raises('only approved time reaches an invoice, when the policy says so', $$select create_invoice_draft('00000000-0000-0000-0000-00000000f001', current_date - 30, current_date)$$);
select save_finance_settings('{"invoice_approved_time_only":false}'::jsonb);
select create_invoice_draft('00000000-0000-0000-0000-00000000f001', current_date - 30, current_date);
select t.eq('a fixed fee bills nothing by the hour', (select amount from invoices_list('00000000-0000-0000-0000-00000000f001') where status = 'draft')::bigint, 0);
select save_invoice_extra((select id from invoices_list('00000000-0000-0000-0000-00000000f001') where status = 'draft'), jsonb_build_object('description', 'Discovery, first half', 'amount', 4250,
  'line_id', (select id from team_hour_lines('00000000-0000-0000-0000-00000000f001') where item = 'Discovery')));
select t.eq('an instalment of the fixed fee is added', (select amount from invoices_list('00000000-0000-0000-0000-00000000f001') where status = 'draft')::bigint, 4250);
select issue_invoice((select id from invoices_list('00000000-0000-0000-0000-00000000f001') where status = 'draft'), 'INV-1');
select t.raises('an issued invoice cannot be changed', $$select save_invoice_extra((select id from invoices_list('00000000-0000-0000-0000-00000000f001') where ref = 'INV-1'), '{"description":"more","amount":1}'::jsonb)$$);
select mark_invoice_paid((select id from invoices_list('00000000-0000-0000-0000-00000000f001') where ref = 'INV-1'), 'BACS');
select t.eq('an invoice is marked paid', t.n($$select * from invoices_list('00000000-0000-0000-0000-00000000f001') where ref = 'INV-1' and paid_at is not null$$), 1);
select t.as_user('bob');
select t.eq('Sales never sees invoices', t.n($$select * from invoices_list(null)$$), 0);
select t.as_user('lawrence');
select t.eq('Giving sees no quotes', jsonb_array_length(quotes_list()), 0);
select t.eq('... no rate card', jsonb_array_length(rate_card_list()), 0);
select t.as_user('cef');
select t.eq('a partner sees no quotes', jsonb_array_length(quotes_list()) + jsonb_array_length(my_proposals()), 0);
select t.as_user('heath');
select save_finance_settings('{"expense_receipt_over":"50","expense_note_over":"100"}'::jsonb);
select t.as_user('bob');
select save_expense(null, '{"spent_on":"2026-12-05","category":"meals","description":"Dinner, receipt lost","amount":"120","no_receipt_reason":"Lost"}'::jsonb);
select t.raises('a claim over the limit needs a receipt', $$select submit_expenses(array(select (e->>'id')::uuid from jsonb_array_elements(my_expenses()) e where e->>'description' = 'Dinner, receipt lost'))$$);
select t.eq('accounts tables stay closed', (select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and table_name in ('finance_settings', 'rate_card', 'quotes', 'quote_lines', 'line_rates', 'family_budgets', 'staff_costs', 'overhead_months', 'invoice_extras')), 0);
reset role;
update profiles set team_role = null where id in ('00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-0000000000b1');
update finance_settings set expense_receipt_over = null, expense_note_over = null;

-- Notification centre and staff channels (0059)
reset role;
delete from notifications;
update profiles set team_role = 'ops' where id = '00000000-0000-0000-0000-0000000000b1';
create function t.ch(n text) returns uuid language sql stable security definer as $$ select id from public.channels where name = n $$;
grant execute on function t.ch(text) to authenticated;
set role authenticated;
select t.as_user('margaret');
select t.eq('a family member has no channels', jsonb_array_length(my_channels()), 0);
select t.raises('... cannot read one', $$select channel_feed(t.ch('general'))$$);
select t.raises('... cannot post', $$select channel_post(t.ch('general'), '', 'Hello')$$);
select t.as_user('cef');
select t.eq('a partner has no channels', jsonb_array_length(my_channels()), 0);
select t.raises('... cannot post', $$select channel_post(t.ch('general'), '', 'Hello')$$);
select t.as_user('eastside');
select t.raises('a charity cannot read a channel', $$select channel_feed(t.ch('general'))$$);
select t.as_user('bob');
select t.raises('channel tables stay closed, even to staff', 'select * from channel_posts');
select t.eq('the team sees the five channels', jsonb_array_length(my_channels()), 5);
select t.raises('only Operations posts in Announcements', $$select channel_post(t.ch('announcements'), '', 'Hello all')$$);
select channel_seen(t.ch('general'), true);
select t.as_user('lawrence');
select channel_post(t.ch('general'), 'Office closed Friday', 'Secret detail about the Lau family');
select t.as_user('heath');
select t.eq('a new post notifies the rest of the team', t.n($$select * from notifications where kind = 'channel' and title = 'New post in #general' and link = '/advisor/channels/general'$$), 1);
select t.eq('... and shows as unread', (select (c->>'unread')::int from jsonb_array_elements(my_channels()) c where c->>'name' = 'general'), 1);
select t.eq('... never with what was written', t.n($$select * from notifications where title like '%Secret%' or title like '%Friday%' or title like '%Lawrence%'$$), 0);
select t.as_user('bob');
select t.eq('a muted channel does not notify', t.n($$select * from notifications where kind = 'channel'$$), 0);
select t.eq('the team reads the post', t.n($$select * from jsonb_array_elements(channel_feed(t.ch('general'))) p where p->>'authorName' = 'Lawrence Ho'$$), 1);
select channel_reply((select (p->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('general'))) p limit 1), 'Noted');
select t.raises('you cannot edit someone else''s post', $$select channel_edit_post((select (p->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('general'))) p limit 1), '', 'Changed')$$);
select t.raises('... or delete it', $$select channel_delete((select (p->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('general'))) p limit 1))$$);
select t.raises('only Operations pins', $$select channel_pin((select (p->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('general'))) p limit 1), true)$$);
select t.raises('only Operations adds channels', $$select channel_save(null, 'random', '', false)$$);
select t.as_user('lawrence');
select t.eq('a reply notifies the post''s author', t.n($$select * from notifications where title = 'New reply in #general'$$), 1);
select t.as_user('heath');
select channel_seen(t.ch('general'));
select t.eq('reading a channel clears its unread count', (select (c->>'unread')::int from jsonb_array_elements(my_channels()) c where c->>'name' = 'general'), 0);
select channel_post(t.ch('announcements'), 'Welcome', 'Operations can post announcements');
select channel_pin((select (p->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1), true);
select t.eq('Operations pins a post', t.n($$select * from jsonb_array_elements(channel_feed(t.ch('announcements'))) p where (p->>'pinned')::boolean$$), 1);
select channel_save(null, 'events', 'Dinners and gatherings', false);
select t.eq('Operations adds a channel', jsonb_array_length(my_channels()), 6);
select channel_delete((select (p->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('general'))) p limit 1));
select t.eq('Operations can remove any post', jsonb_array_length(channel_feed(t.ch('general'))), 0);
-- notification centre
select t.as_user('lawrence');
select t.eq('Lawrence has notifications to work with', t.n($$select * from notifications$$), 2);
select mark_notifications_read();
select mark_notifications_unread(array(select id from notifications where title = 'New reply in #general'));
select t.eq('a notification can be marked unread again', t.n($$select * from notifications where read_at is null$$), 1);
select clear_notifications(array(select id from notifications where title = 'New reply in #general'));
select t.eq('clearing hides it and marks it read', t.n($$select * from notifications where cleared_at is not null and read_at is not null$$), 1);
select mark_notifications_unread(array(select id from notifications where cleared_at is not null));
select t.eq('... a cleared one cannot be marked unread', t.n($$select * from notifications where read_at is null$$), 0);
select clear_notifications(array(select id from notifications where cleared_at is not null), false);
select t.eq('a cleared notification can be brought back', t.n($$select * from notifications where cleared_at is not null$$), 0);
select clear_notifications();
select t.eq('clear all', t.n($$select * from notifications where cleared_at is null$$), 0);
select t.as_user('bob');
select t.eq('each person sees only their own notifications', t.n($$select * from notifications where user_id <> auth.uid()$$), 0);
select t.eq('channel tables have no grants for signed-in users', (select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and table_name in ('channels', 'channel_posts', 'channel_replies', 'channel_state')), 0);
-- Reactions and "seen by" (0060)
reset role;
create function t.ann() returns uuid language sql stable security definer as $$ select p.id from public.channel_posts p join public.channels c on c.id = p.channel_id where c.name = 'announcements' limit 1 $$;
grant execute on function t.ann() to authenticated;
set role authenticated;
select t.as_user('margaret');
select t.raises('a family member cannot react', $$select channel_react(t.ann(), null, '👍')$$);
select t.as_user('cef');
select t.raises('... nor a partner', $$select channel_react(t.ann(), null, '👍')$$);
select t.as_user('bob');
select t.eq('the post''s author does not count as seeing it, and Bob has not opened the channel', jsonb_array_length((select p->'seenBy' from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1)), 0);
select t.eq('a reaction goes on', channel_react(t.ann(), null, '👍')::int, 1);
select t.eq('... and the same again takes it back', channel_react(t.ann(), null, '👍')::int, 0);
select channel_react(t.ann(), null, '❤️');
select t.raises('only the fixed set of reactions', $$select channel_react(t.ann(), null, 'free text')$$);
select t.raises('you react to a post or a reply, not both', $$select channel_react(t.ann(), t.ann(), '👍')$$);
select t.raises('the reactions table stays closed, even to staff', 'select * from channel_reactions');
select t.raises('the grouping helper is not callable directly', $$select channel_reactions_of(t.ann(), null)$$);
select t.eq('the feed shows the reaction as yours', (select (p->'reactions'->0->>'mine')::boolean::int from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1), 1);
select channel_seen(t.ch('announcements'));
select t.eq('opening the channel counts as seeing its posts', (select (p->'seenBy'->0->>'id' = '00000000-0000-0000-0000-0000000000b0')::int from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1), 1);
select t.as_user('lawrence');
select t.eq('another colleague sees the reaction, not as theirs', (select (p->'reactions'->0->>'mine')::boolean::int from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1), 0);
select t.eq('... with who reacted', (select (p->'reactions'->0->>'n')::int from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1), 1);
select channel_reply(t.ann(), 'Thank you');
select t.as_user('bob');
select channel_react(null, (select (p->'replies'->0->>'id')::uuid from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1), '🎉');
select t.eq('a reply takes reactions too', jsonb_array_length((select p->'replies'->0->'reactions' from jsonb_array_elements(channel_feed(t.ch('announcements'))) p limit 1)), 1);
select t.eq('your own reactions are in your data export', jsonb_array_length(export_my_channel_posts()->'reactions'), 2);
select t.as_user('heath');
select channel_delete(t.ann());
reset role;
select t.eq('removing a post removes its reactions', (select count(*)::int from channel_reactions), 0);
set role authenticated;
select t.eq('the reactions table has no grants for signed-in users', (select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and table_name = 'channel_reactions'), 0);
reset role;
update profiles set team_role = null where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;

-- Fuller profiles (0061)
select t.as_user('bob');
select save_my_card('{"title":"Head of Delivery","pronunciation":"BOB EM-bur-ee","languages":["English","Cantonese","English"," "],"expertise":["Family governance","Succession"],
  "startDate":"2025-08-01","reportsTo":"00000000-0000-0000-0000-0000000000b1","linkedin":"https://www.linkedin.com/in/bob-example","workDays":[1,2,3,4,9],"workStart":"09:00","workEnd":"17:30","timezone":"Europe/London"}');
select t.eq('languages are kept once each, without blanks', jsonb_array_length(profile_card('00000000-0000-0000-0000-0000000000b0') -> 'languages')::bigint, 2);
select t.eq('working days outside the week are dropped', jsonb_array_length(profile_card('00000000-0000-0000-0000-0000000000b0') -> 'workDays')::bigint, 4);
select t.eq('a colleague sees the reporting line', ((profile_card('00000000-0000-0000-0000-0000000000b0') -> 'reportsTo' ->> 'name') = 'Heath Stone')::int, 1);
select t.raises('you cannot report to yourself', $$select save_my_card('{"reportsTo":"00000000-0000-0000-0000-0000000000b0"}')$$);
select t.raises('you cannot report to a family member', $$select save_my_card('{"reportsTo":"00000000-0000-0000-0000-0000000000a1"}')$$);
select t.raises('a link that is not a LinkedIn profile is refused', $$select save_my_card('{"linkedin":"https://example.com/in/bob"}')$$);
select t.raises('hours must end after they start', $$select save_my_card('{"workStart":"18:00","workEnd":"09:00"}')$$);
select t.raises('a start date in the future is refused', $$select save_my_card('{"startDate":"2999-01-01"}')$$);
select t.raises('a broken time is refused', $$select save_my_card('{"workStart":"25:99"}')$$);
select t.eq('the team can list colleagues for the reporting line', (jsonb_array_length(team_people()) >= 3)::int, 1);
select t.as_user('margaret');
select t.eq('a family sees their advisor''s languages and expertise', (jsonb_array_length(profile_card('00000000-0000-0000-0000-0000000000b0') -> 'expertise') = 2)::int, 1);
select t.eq('... and their working days', (jsonb_array_length(profile_card('00000000-0000-0000-0000-0000000000b0') -> 'workDays') = 4)::int, 1);
select t.eq('... but not who they report to', (profile_card('00000000-0000-0000-0000-0000000000b0') -> 'reportsTo' = 'null'::jsonb)::int, 1);
select t.eq('a family gets nobody from the team list', jsonb_array_length(team_people())::bigint, 0);
select save_my_card('{"title":"Grandmother of five","pronunciation":"MAR-guh-ret","languages":["English"],"expertise":["Investing"],"startDate":"2020-01-01",
  "reportsTo":"00000000-0000-0000-0000-0000000000b0","linkedin":"https://www.linkedin.com/in/margaret-example","workDays":[1,2],"workStart":"09:00","workEnd":"10:00","public":false}');
reset role;
select t.eq('a family member keeps a short profile: no expertise, start date, manager, LinkedIn or hours stored',
  (select (cardinality(expertise) = 0 and start_date is null and reports_to is null and linkedin = '' and cardinality(work_days) = 0 and work_start is null)::int
     from member_profiles where user_id = '00000000-0000-0000-0000-0000000000a1'), 1);
set role authenticated;
select t.eq('... but their name pronunciation is kept', ((profile_card('00000000-0000-0000-0000-0000000000a1') ->> 'pronunciation') = 'MAR-guh-ret')::int, 1);
select t.as_user('cef');
select t.eq('a partner sees the team''s expertise', (jsonb_array_length(profile_card('00000000-0000-0000-0000-0000000000b0') -> 'expertise') = 2)::int, 1);
select t.eq('... but not the reporting line', (profile_card('00000000-0000-0000-0000-0000000000b0') -> 'reportsTo' = 'null'::jsonb)::int, 1);
select save_my_card('{"title":"Partner lead","expertise":["Trusts"],"reportsTo":"00000000-0000-0000-0000-0000000000b0"}');
reset role;
select t.eq('a partner may list expertise but not a reporting line', (select (cardinality(expertise) = 1 and reports_to is null)::int from member_profiles where user_id = '00000000-0000-0000-0000-0000000000d1'), 1);
set role authenticated;
select t.as_user('eastside');
select t.raises('a charity still cannot see a partner''s card', $$select profile_card('00000000-0000-0000-0000-0000000000d1')$$);

-- Base currency (0062)
reset role;
select t.eq('the firm''s base currency is US dollars', (select (currency = 'USD')::int from finance_settings where id = 1), 1);
select t.eq('no sales tax by default under US rules', (select (vat_rate = 0)::int from finance_settings where id = 1), 1);
select t.eq('new expense claims start in US dollars', (select (column_default like '''USD''%')::int from information_schema.columns where table_name = 'expenses' and column_name = 'currency'), 1);
set role authenticated;

-- Nobody but the server may wipe a table (0031)
select t.eq('no table can be wiped, triggered or referenced by visitors or signed-in users',
  (select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')), 0);
select t.eq('visitors have no rights on the task and Giving tables', (select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'
  and table_name in ('task_comments', 'task_items', 'giving_areas', 'giving_comments', 'giving_reviews', 'giving_strategies', 'dd_requests', 'deletion_requests')), 0);
\echo ALL DATABASE PRIVACY TESTS PASSED
