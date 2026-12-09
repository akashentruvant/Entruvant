-- Academy 2: a proper course player.
-- Lessons gain sections (modules), resources, and knowledge checks (quizzes) whose answers stay on the server.
-- Each person gets private notes and resume-where-you-left-off; families discuss a lesson among themselves and
-- with their advisor (never with other families); advisors give feedback on assignments; courses carry live sessions.
-- New tables are closed: everything goes through the functions below, which check who is asking.

alter type lesson_kind add value if not exists 'quiz';

alter table courses
  add column format text not null default 'self' check (format in ('self', 'live')),
  add column outcomes text not null default '' check (char_length(outcomes) <= 2000);

alter table lessons
  add column section text not null default '' check (char_length(section) <= 120),
  -- [{ "name": "...", "url": "https://..." }]
  add column resources jsonb not null default '[]' check (jsonb_typeof(resources) = 'array'),
  -- [{ "q": "...", "options": ["...", "..."] }]: the questions only. Answers live in quiz_keys.
  add column quiz jsonb not null default '[]' check (jsonb_typeof(quiz) = 'array'),
  add column pass_mark int check (pass_mark between 0 and 100);

create table quiz_keys (
  lesson_id uuid primary key references lessons on delete cascade,
  answers int[] not null
);

create table quiz_results (
  user_id uuid not null references profiles on delete cascade,
  lesson_id uuid not null references lessons on delete cascade,
  family_id uuid not null references families on delete cascade,
  score int not null check (score between 0 and 100),
  at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table lesson_notes (
  user_id uuid not null references profiles on delete cascade,
  lesson_id uuid not null references lessons on delete cascade,
  body text not null check (char_length(body) <= 10000),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table lesson_views (
  user_id uuid not null references profiles on delete cascade,
  lesson_id uuid not null references lessons on delete cascade,
  family_id uuid not null references families on delete cascade,
  seconds int not null default 0 check (seconds >= 0),
  at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table lesson_feedback (
  user_id uuid not null references profiles on delete cascade,
  lesson_id uuid not null references lessons on delete cascade,
  family_id uuid not null references families on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  by_id uuid references profiles on delete set null,
  at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table lesson_comments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons on delete cascade,
  family_id uuid not null references families on delete cascade,
  user_id uuid references profiles on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  at timestamptz not null default now()
);
create index on lesson_comments (family_id, lesson_id, at);

create table course_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses on delete cascade,
  family_id uuid references families on delete cascade,  -- null: every family the course is open to
  starts timestamptz not null,
  minutes int not null default 60 check (minutes between 5 and 600),
  place text not null default '' check (char_length(place) <= 160),
  join_url text check (join_url is null or join_url ~ '^https://'),
  note text not null default '' check (char_length(note) <= 1000)
);
create index on course_sessions (course_id, starts);

alter table quiz_keys enable row level security;
alter table quiz_results enable row level security;
alter table lesson_notes enable row level security;
alter table lesson_views enable row level security;
alter table lesson_feedback enable row level security;
alter table lesson_comments enable row level security;
alter table course_sessions enable row level security;
revoke all on quiz_keys, quiz_results, lesson_notes, lesson_views, lesson_feedback, lesson_comments, course_sessions from anon, authenticated;

create function lesson_course(lid uuid) returns uuid language sql stable security definer set search_path = public as
$$ select course_id from lessons where id = lid $$;

-- What a family member needs to take a course: their own notes, place, quiz scores and feedback,
-- their family's discussion, and the course's sessions. Nothing about other members' notes or scores.
create function my_course(cid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); fam uuid := my_family_id();
begin
  if fam is null or not course_unlocked(cid) then raise exception 'This course is not open to you.'; end if;
  return jsonb_build_object(
    'notes', coalesce((select jsonb_object_agg(n.lesson_id, n.body) from lesson_notes n join lessons l on l.id = n.lesson_id
                       where n.user_id = me and l.course_id = cid), '{}'),
    'views', coalesce((select jsonb_agg(jsonb_build_object('lessonId', v.lesson_id, 'seconds', v.seconds, 'at', v.at) order by v.at desc)
                       from lesson_views v join lessons l on l.id = v.lesson_id where v.user_id = me and l.course_id = cid), '[]'),
    'quiz', coalesce((select jsonb_object_agg(q.lesson_id, q.score) from quiz_results q join lessons l on l.id = q.lesson_id
                      where q.user_id = me and l.course_id = cid), '{}'),
    'feedback', coalesce((select jsonb_object_agg(f.lesson_id, jsonb_build_object('body', f.body, 'by', name_of(f.by_id), 'at', f.at))
                          from lesson_feedback f join lessons l on l.id = f.lesson_id where f.user_id = me and l.course_id = cid), '{}'),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'lessonId', c.lesson_id, 'userId', c.user_id, 'by', name_of(c.user_id),
                            'body', c.body, 'at', c.at) order by c.at)
                          from lesson_comments c join lessons l on l.id = c.lesson_id where c.family_id = fam and l.course_id = cid), '[]'),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'starts', s.starts, 'minutes', s.minutes, 'place', s.place,
                            'joinUrl', s.join_url, 'note', s.note) order by s.starts)
                          from course_sessions s where s.course_id = cid and (s.family_id is null or s.family_id = fam)), '[]'));
end $$;

-- Where each member of the family most recently was, for "Continue learning". Own only.
create function my_last_lesson() returns table (lesson_id uuid, course_id uuid, seconds int, at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.lesson_id, l.course_id, v.seconds, v.at from lesson_views v join lessons l on l.id = v.lesson_id
  where v.user_id = auth.uid() and my_family_id() is not null and course_unlocked(l.course_id)
  order by v.at desc limit 1 $$;

create function touch_lesson(lid uuid, secs int default 0) returns void language plpgsql security definer set search_path = public as $$
declare fam uuid := my_family_id();
begin
  if fam is null or my_role() <> 'family' or not course_unlocked(lesson_course(lid)) then raise exception 'This lesson is not open to you.'; end if;
  insert into lesson_views (user_id, lesson_id, family_id, seconds) values (auth.uid(), lid, fam, greatest(coalesce(secs, 0), 0))
  on conflict (user_id, lesson_id) do update set seconds = excluded.seconds, at = now();
end $$;

-- Private notes: only the writer ever reads them, not even their advisor.
create function save_lesson_note(lid uuid, body text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not mfa_ok() or auth.uid() is null or not course_unlocked(lesson_course(lid)) then raise exception 'This lesson is not open to you.'; end if;
  if coalesce(trim(body), '') = '' then
    delete from lesson_notes where user_id = auth.uid() and lesson_id = lid;
  else
    insert into lesson_notes (user_id, lesson_id, body) values (auth.uid(), lid, body)
    on conflict (user_id, lesson_id) do update set body = excluded.body, updated_at = now();
  end if;
end $$;

-- Discussion on a lesson: the family and its advisor only.
create function add_lesson_comment(lid uuid, body text, fid uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare fam uuid := coalesce(fid, my_family_id()); cid uuid := lesson_course(lid); nid uuid; m record; t text;
begin
  if fam is null or cid is null then raise exception 'This lesson is not open to you.'; end if;
  if my_role() = 'family' then
    if fam <> my_family_id() or not course_unlocked(cid) then raise exception 'This lesson is not open to you.'; end if;
  elsif not is_advisor_of(fam) then raise exception 'Only this family''s advisor can reply here.';
  end if;
  insert into lesson_comments (lesson_id, family_id, user_id, body) values (lid, fam, auth.uid(), trim(body)) returning id into nid;
  select name_of(auth.uid()) || ' commented on “' || l.title || '”' into t from lessons l where l.id = lid;
  for m in select id from profiles where family_id = fam and role = 'family' and status = 'active'
           union select advisor_id from families where id = fam loop
    perform notify(m.id, auth.uid(), 'comment', t, fam, '/family/academy/' || cid || '?lesson=' || lid, '/advisor/families/' || fam || '?tab=academy');
  end loop;
  return nid;
end $$;

create function delete_lesson_comment(id_ uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not mfa_ok() then raise exception 'Not allowed.'; end if;
  delete from lesson_comments where id = id_ and user_id = auth.uid();
  if not found then raise exception 'You can remove only your own comments.'; end if;
end $$;

-- Knowledge checks: marked on the server, so the answers never reach the browser before you answer.
create function submit_quiz(lid uuid, choices int[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare fam uuid := my_family_id(); k int[]; l lessons; n int; right_ int := 0; s int; i int; correct jsonb := '[]';
begin
  select * into l from lessons where id = lid;
  if fam is null or my_role() <> 'family' or l.id is null or not course_unlocked(l.course_id) then raise exception 'This lesson is not open to you.'; end if;
  select answers into k from quiz_keys where lesson_id = lid;
  n := coalesce(array_length(k, 1), 0);
  if n = 0 then raise exception 'This knowledge check has no answers set yet.'; end if;
  if coalesce(array_length(choices, 1), 0) <> n then raise exception 'Answer every question.'; end if;
  for i in 1..n loop
    if choices[i] = k[i] then right_ := right_ + 1; end if;
    correct := correct || to_jsonb(choices[i] = k[i]);
  end loop;
  s := round(100.0 * right_ / n);
  insert into quiz_results (user_id, lesson_id, family_id, score) values (auth.uid(), lid, fam, s)
  on conflict (user_id, lesson_id) do update set score = greatest(quiz_results.score, excluded.score), at = now();
  if s >= coalesce(l.pass_mark, 0) then
    insert into lesson_progress (user_id, family_id, lesson_id) values (auth.uid(), fam, lid)
    on conflict (user_id, lesson_id) do nothing;
  end if;
  return jsonb_build_object('score', s, 'passed', s >= coalesce(l.pass_mark, 0), 'correct', correct);
end $$;

create function save_quiz_key(lid uuid, answers int[]) returns void language plpgsql security definer set search_path = public as $$
declare q jsonb; i int;
begin
  if not is_staff() then raise exception 'Only the Entruvant team can set answers.'; end if;
  select quiz into q from lessons where id = lid;
  if q is null then raise exception 'Lesson not found.'; end if;
  if coalesce(array_length(answers, 1), 0) <> jsonb_array_length(q) then raise exception 'Give one answer for each question.'; end if;
  for i in 1..coalesce(array_length(answers, 1), 0) loop
    if answers[i] < 0 or answers[i] >= jsonb_array_length(q -> (i - 1) -> 'options') then raise exception 'Answer % is not one of its options.', i; end if;
  end loop;
  insert into quiz_keys (lesson_id, answers) values (lid, answers) on conflict (lesson_id) do update set answers = excluded.answers;
end $$;

create function quiz_key(lid uuid) returns int[] language sql stable security definer set search_path = public as
$$ select answers from quiz_keys where lesson_id = lid and is_staff() $$;

-- Advisors: feedback on a member's assignment. Only that member (and the advisor) sees it.
create function give_feedback(uid uuid, lid uuid, body text) returns void language plpgsql security definer set search_path = public as $$
declare fam uuid; t text;
begin
  select family_id into fam from profiles where id = uid and role = 'family';
  if fam is null or not is_advisor_of(fam) then raise exception 'Only this family''s advisor can give feedback.'; end if;
  if not exists (select 1 from lesson_progress where user_id = uid and lesson_id = lid) then raise exception 'Nothing has been submitted yet.'; end if;
  insert into lesson_feedback (user_id, lesson_id, family_id, body, by_id) values (uid, lid, fam, trim(body), auth.uid())
  on conflict (user_id, lesson_id) do update set body = excluded.body, by_id = excluded.by_id, at = now();
  select name_of(auth.uid()) || ' left feedback on “' || title || '”' into t from lessons where id = lid;
  perform notify(uid, auth.uid(), 'comment', t, fam, '/family/academy/' || lesson_course(lid) || '?lesson=' || lid, '/advisor/families/' || fam || '?tab=academy');
end $$;

-- Advisors: the Academy for one family. Scores, feedback, last visit and the family's discussion. Never anyone's notes.
create function team_academy(fid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_advisor_of(fid) then return jsonb_build_object('quiz', '[]'::jsonb, 'feedback', '[]'::jsonb, 'views', '[]'::jsonb, 'comments', '[]'::jsonb); end if;
  return jsonb_build_object(
    'quiz', coalesce((select jsonb_agg(jsonb_build_object('userId', user_id, 'lessonId', lesson_id, 'score', score, 'at', at)) from quiz_results where family_id = fid), '[]'),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('userId', user_id, 'lessonId', lesson_id, 'body', body, 'by', name_of(by_id), 'at', at)) from lesson_feedback where family_id = fid), '[]'),
    'views', coalesce((select jsonb_agg(jsonb_build_object('userId', user_id, 'lessonId', lesson_id, 'at', at)) from lesson_views where family_id = fid), '[]'),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'lessonId', lesson_id, 'userId', user_id, 'by', name_of(user_id), 'body', body, 'at', at) order by at)
                          from lesson_comments where family_id = fid), '[]'));
end $$;

-- Live sessions for a course. Team writes; families read through my_course.
create function course_sessions_for(cid uuid) returns setof course_sessions language sql stable security definer set search_path = public as
$$ select * from course_sessions where course_id = cid and is_staff() order by starts $$;

create function save_course_session(x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid := nullif(x ->> 'id', '')::uuid;
begin
  if not is_staff() then raise exception 'Only the Entruvant team can schedule sessions.'; end if;
  if (x ->> 'family_id') is not null and not (is_advisor_of((x ->> 'family_id')::uuid) or is_ops()) then
    raise exception 'You can schedule a session only for a family you advise.';
  end if;
  if sid is null then
    insert into course_sessions (course_id, family_id, starts, minutes, place, join_url, note)
    values ((x ->> 'course_id')::uuid, (x ->> 'family_id')::uuid, (x ->> 'starts')::timestamptz, coalesce((x ->> 'minutes')::int, 60),
            coalesce(x ->> 'place', ''), nullif(x ->> 'join_url', ''), coalesce(x ->> 'note', '')) returning id into sid;
  else
    update course_sessions set starts = (x ->> 'starts')::timestamptz, minutes = coalesce((x ->> 'minutes')::int, 60), place = coalesce(x ->> 'place', ''),
      join_url = nullif(x ->> 'join_url', ''), note = coalesce(x ->> 'note', ''), family_id = (x ->> 'family_id')::uuid where id = sid;
  end if;
  return sid;
end $$;

create function delete_course_session(sid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team can remove sessions.'; end if;
  delete from course_sessions where id = sid;
end $$;

revoke execute on function lesson_course(uuid), my_course(uuid), my_last_lesson(), touch_lesson(uuid, int), save_lesson_note(uuid, text),
  add_lesson_comment(uuid, text, uuid), delete_lesson_comment(uuid), submit_quiz(uuid, int[]), save_quiz_key(uuid, int[]), quiz_key(uuid),
  give_feedback(uuid, uuid, text), team_academy(uuid), course_sessions_for(uuid), save_course_session(jsonb), delete_course_session(uuid) from public, anon;
grant execute on function my_course(uuid), my_last_lesson(), touch_lesson(uuid, int), save_lesson_note(uuid, text),
  add_lesson_comment(uuid, text, uuid), delete_lesson_comment(uuid), submit_quiz(uuid, int[]), save_quiz_key(uuid, int[]), quiz_key(uuid),
  give_feedback(uuid, uuid, text), team_academy(uuid), course_sessions_for(uuid), save_course_session(jsonb), delete_course_session(uuid) to authenticated;

-- The Leadership Pathway is taught live: mark it so, and put each course's two lessons into sections.
update courses set format = 'live' where program is not null;
update lessons set section = case when kind = 'assignment' then 'Your project' else 'Before the session' end
where course_id in (select id from courses where program is not null);
