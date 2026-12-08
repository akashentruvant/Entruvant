-- Same people as src/data/seed.ts.
insert into auth.users (id) values
 ('00000000-0000-0000-0000-0000000000b0'), ('00000000-0000-0000-0000-0000000000b1'),
 ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2'),
 ('00000000-0000-0000-0000-0000000000a3'), ('00000000-0000-0000-0000-0000000000c1'),
 ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000e1'),
 ('00000000-0000-0000-0000-0000000000b2');
insert into partners (id, name) values ('00000000-0000-0000-0000-00000000aa01', 'CEF');
insert into charities (id, name) values ('00000000-0000-0000-0000-00000000cc01', 'Eastside Night Shelter');
insert into profiles (id, email, name, role, status) values
 ('00000000-0000-0000-0000-0000000000b0', 'bob@entruvant.com', 'Bob Embury', 'advisor', 'active'),
 ('00000000-0000-0000-0000-0000000000b1', 'heath@entruvant.com', 'Heath Stone', 'advisor', 'active');
insert into profiles (id, email, name, role, status, team_role) values
 ('00000000-0000-0000-0000-0000000000b2', 'lawrence@entruvant.com', 'Lawrence Ho', 'advisor', 'active', 'giving');
insert into profiles (id, email, name, role, status, partner_id) values
 ('00000000-0000-0000-0000-0000000000d1', 'cef@partners.entruvant.com', 'CEF team', 'partner', 'active', '00000000-0000-0000-0000-00000000aa01');
insert into profiles (id, email, name, role, status, charity_id) values
 ('00000000-0000-0000-0000-0000000000e1', 'eastside@charities.entruvant.com', 'Eastside', 'charity', 'active', '00000000-0000-0000-0000-00000000cc01');
insert into cohorts (id, partner_id, name, season, seats) values
 ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000aa01', 'CEF Family Legacy Cohort', 'Spring 2027', 40);
insert into families (id, name, advisor_id, stage, partner_id, cohort_id) values
 ('00000000-0000-0000-0000-00000000f001', 'The Lau family', '00000000-0000-0000-0000-0000000000b0', 'discovery', '00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-00000000c001'),
 ('00000000-0000-0000-0000-00000000f002', 'The Okafor family', '00000000-0000-0000-0000-0000000000b1', 'snapshot', '00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-00000000c001');
insert into profiles (id, email, name, role, status, family_id) values
 ('00000000-0000-0000-0000-0000000000a1', 'margaret@lau.family', 'Margaret Lau', 'family', 'active', '00000000-0000-0000-0000-00000000f001'),
 ('00000000-0000-0000-0000-0000000000a2', 'david@lau.family', 'David Lau', 'family', 'active', '00000000-0000-0000-0000-00000000f001'),
 ('00000000-0000-0000-0000-0000000000a3', 'grace@lau.family', 'Grace Lau', 'family', 'invited', '00000000-0000-0000-0000-00000000f001'),
 ('00000000-0000-0000-0000-0000000000c1', 'peter@okafor.family', 'Peter Okafor', 'family', 'active', '00000000-0000-0000-0000-00000000f002');
insert into answers (user_id, family_id, question_id, text, shared_with) values
 ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000f001', 'q01', 'Shared story', 'family'),
 ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000f001', 'q04', 'Private worry', 'advisor'),
 ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000f001', 'q06', 'David private', 'advisor'),
 ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000f001', 'q07', 'David only me', 'me');
insert into ratings (user_id, family_id, area, now_score, hope_score) values
 ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000f001', 'Family', 6, 8);
insert into documents (id, family_id, title, kind, status, author_id, body) values
 ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000f001', 'Snapshot', 'snapshot', 'published', '00000000-0000-0000-0000-0000000000b0', 'x'),
 ('00000000-0000-0000-0000-00000000d002', '00000000-0000-0000-0000-00000000f001', 'Blueprint draft', 'blueprint', 'draft', '00000000-0000-0000-0000-0000000000b0', 'x');
insert into messages (family_id, private_to, from_user_id, body) values
 ('00000000-0000-0000-0000-00000000f001', null, '00000000-0000-0000-0000-0000000000b0', 'Family thread'),
 ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000b0', 'David private thread');
insert into courses (id, stage, title) values
 ('00000000-0000-0000-0000-00000000e001', 'snapshot', 'Beginning well'),
 ('00000000-0000-0000-0000-00000000e002', 'discovery', 'Hard things'),
 ('00000000-0000-0000-0000-00000000e003', 'blueprint', 'Living the Blueprint');
insert into lessons (id, course_id, ord, title, kind) values
 ('00000000-0000-0000-0000-0000000e0101', '00000000-0000-0000-0000-00000000e001', 1, 'Reflection', 'assignment'),
 ('00000000-0000-0000-0000-0000000e0301', '00000000-0000-0000-0000-00000000e003', 1, 'Locked lesson', 'reading');
insert into lesson_progress (user_id, family_id, lesson_id, response) values
 ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000e0101', 'Margaret reflection');
truncate audit_events, outbox;
