-- Forms: the team writes a questionnaire once and sends it to a family, or to chosen members of one.
-- Each person answers in their own words, saves as they go and submits when ready.
--
-- Who sees what:
--   the team: every form (to write and send); a sent form's answers only if they advise that family or sent it.
--   a recipient: the forms sent to them, and their own answers. Never another member's.
--   the rest of the family, partners, charities: nothing.
-- A sent form keeps a copy of its questions, so editing the form later never changes what someone was asked.
-- Tables are closed; everything goes through the functions below. Opening someone's answers is logged.

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request', 'academy', 'form'));

create table forms (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 140),
  intro text not null default '' check (length(intro) <= 2000),
  -- [{ id, kind, label, help, options[], required }]
  questions jsonb not null default '[]' check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 60),
  archived boolean not null default false,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table forms enable row level security;
revoke all on forms from anon, authenticated;

create table form_sends (
  id uuid primary key default gen_random_uuid(),
  form_id uuid references forms on delete set null,
  family_id uuid not null references families on delete cascade,
  title text not null,
  intro text not null default '',
  questions jsonb not null,
  message text not null default '' check (length(message) <= 1000),
  due date,
  sent_by uuid references profiles on delete set null,
  sent_at timestamptz not null default now(),
  closed boolean not null default false
);
create index on form_sends (family_id, sent_at desc);
alter table form_sends enable row level security;
revoke all on form_sends from anon, authenticated;

create table form_answers (
  send_id uuid not null references form_sends on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object'),
  status text not null default 'waiting' check (status in ('waiting', 'started', 'submitted')),
  updated_at timestamptz,
  submitted_at timestamptz,
  primary key (send_id, user_id)
);
create index on form_answers (user_id);
alter table form_answers enable row level security;
revoke all on form_answers from anon, authenticated;

-- Questions as the server keeps them: known kinds only, labels trimmed, choices only where they mean something.
create function clean_questions(q jsonb) returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', coalesce(nullif(left(x ->> 'id', 40), ''), 'q' || n),
    'kind', case when x ->> 'kind' in ('short', 'long', 'choice', 'multi', 'scale', 'yesno', 'date') then x ->> 'kind' else 'short' end,
    'label', left(trim(coalesce(x ->> 'label', '')), 400),
    'help', left(trim(coalesce(x ->> 'help', '')), 400),
    'options', case when x ->> 'kind' in ('choice', 'multi') then coalesce((select jsonb_agg(left(trim(o), 120)) from jsonb_array_elements_text(coalesce(x -> 'options', '[]')) o where trim(o) <> ''), '[]') else '[]' end,
    'required', coalesce((x ->> 'required')::boolean, false)
  ) order by n), '[]')
  from jsonb_array_elements(case when jsonb_typeof(q) = 'array' then q else '[]' end) with ordinality as t(x, n)
  where trim(coalesce(x ->> 'label', '')) <> ''
$$;

-- May the caller read this send's answers? The family's advisor, or whoever sent it.
create function can_read_send(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(is_staff() and exists (select 1 from form_sends s where s.id = sid and (is_advisor_of(s.family_id) or s.sent_by = auth.uid())), false)
$$;

-- The team: write or update a form.
create function save_form(fid uuid, title_ text, intro_ text, questions_ jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare id_ uuid; q jsonb := clean_questions(questions_);
begin
  if not is_staff() then raise exception 'Only the Entruvant team writes forms'; end if;
  if jsonb_array_length(q) = 0 then raise exception 'Add at least one question'; end if;
  if exists (select 1 from jsonb_array_elements(q) x where x ->> 'kind' in ('choice', 'multi') and jsonb_array_length(x -> 'options') < 2) then
    raise exception 'A choice question needs at least two options';
  end if;
  if fid is null then
    insert into forms (title, intro, questions, created_by) values (trim(title_), coalesce(intro_, ''), q, auth.uid()) returning id into id_;
  else
    update forms set title = trim(title_), intro = coalesce(intro_, ''), questions = q, updated_at = now() where id = fid returning id into id_;
    if id_ is null then raise exception 'No such form'; end if;
  end if;
  return id_;
end $$;

create function archive_form(fid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  update forms set archived = on_, updated_at = now() where id = fid;
end $$;

create function staff_forms() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'title', f.title, 'intro', f.intro, 'questions', f.questions, 'archived', f.archived,
    'created_by', f.created_by, 'created_by_name', name_of(f.created_by), 'updated_at', f.updated_at,
    'sent', (select count(*) from form_sends s where s.form_id = f.id)
  ) order by f.archived, f.updated_at desc), '[]')
  from forms f where is_staff()
$$;

-- The team: send a form to a family (members null: every active member), optionally telling them by email.
create function send_form(fid uuid, family uuid, members uuid[], due_ date, message_ text, email_ boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare f forms; sid uuid; m uuid; n int := 0;
begin
  if not is_staff() or not coalesce(is_advisor_of(family) or is_ops(), false) then raise exception 'Only the family''s advisor or Operations can send it'; end if;
  select * into f from forms where id = fid and not archived;
  if f.id is null then raise exception 'No such form'; end if;
  if due_ is not null and due_ < current_date then raise exception 'The date it is due cannot be in the past'; end if;
  insert into form_sends (form_id, family_id, title, intro, questions, message, due, sent_by)
  values (f.id, family, f.title, f.intro, f.questions, left(coalesce(message_, ''), 1000), due_, auth.uid()) returning id into sid;
  for m in select p.id from profiles p where p.family_id = family and p.role = 'family' and p.status = 'active'
           and (members is null or cardinality(members) = 0 or p.id = any(members)) loop
    insert into form_answers (send_id, user_id) values (sid, m);
    perform notify(m, auth.uid(), 'form', name_of(auth.uid()) || ' sent you a form: ' || f.title, family, '/family/forms/' || sid, '/advisor/forms');
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Choose at least one member of the family'; end if;
  update notifications set email = case when email_ then 'now' else 'none' end, emailed_at = case when email_ then null else now() end
  where kind = 'form' and at = now() and emailed_at is null and email = 'digest';
  return sid;
end $$;

create function close_form_send(sid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not can_read_send(sid) then raise exception 'Not allowed'; end if;
  update form_sends set closed = on_ where id = sid;
end $$;

-- The team: what was sent, to whom and how far each person has got. Answers only with with_answers, which is logged.
create function form_sends_for(family uuid default null, sid uuid default null, with_answers boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb; s record;
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', x.id, 'form_id', x.form_id, 'family_id', x.family_id, 'family_name', fa.name, 'title', x.title, 'intro', x.intro,
    'questions', x.questions, 'message', x.message, 'due', x.due, 'sent_by', x.sent_by, 'sent_by_name', name_of(x.sent_by),
    'sent_at', x.sent_at, 'closed', x.closed,
    'recipients', (select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', a.user_id, 'name', name_of(a.user_id), 'status', a.status, 'updated_at', a.updated_at, 'submitted_at', a.submitted_at,
        'answers', case when with_answers and a.status = 'submitted' then a.answers else null end
      ) order by name_of(a.user_id)), '[]') from form_answers a where a.send_id = x.id)
  ) order by x.sent_at desc), '[]') into out
  from form_sends x join families fa on fa.id = x.family_id
  where can_read_send(x.id) and (family is null or x.family_id = family) and (sid is null or x.id = sid);
  if with_answers then
    -- Logged only where there were sent answers to see.
    for s in select x.id, x.family_id, x.title from form_sends x where can_read_send(x.id) and (family is null or x.family_id = family) and (sid is null or x.id = sid)
             and exists (select 1 from form_answers a where a.send_id = x.id and a.status = 'submitted') loop
      perform log_event(s.family_id, 'viewed_answers', 'Form: ' || s.title, s.id);
    end loop;
  end if;
  return out;
end $$;

-- A recipient: the forms sent to me, with my own answers.
create function my_forms() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', x.id, 'family_id', x.family_id, 'title', x.title, 'intro', x.intro, 'questions', x.questions, 'message', x.message,
    'due', x.due, 'sent_by_name', name_of(x.sent_by), 'sent_at', x.sent_at, 'closed', x.closed,
    'status', a.status, 'answers', a.answers, 'updated_at', a.updated_at, 'submitted_at', a.submitted_at
  ) order by (a.status = 'submitted'), x.sent_at desc), '[]')
  from form_answers a join form_sends x on x.id = a.send_id
  where a.user_id = auth.uid() and is_member_of(x.family_id)
$$;

-- A recipient saves as they go, and submits once. Required questions must be answered to submit.
create function save_form_answers(sid uuid, answers_ jsonb, submit boolean) returns void
language plpgsql security definer set search_path = public as $$
declare x form_sends; a form_answers; clean jsonb := '{}'; q jsonb; v jsonb; missing int := 0;
begin
  select * into x from form_sends where id = sid;
  select * into a from form_answers where send_id = sid and user_id = auth.uid();
  if a.send_id is null or not coalesce(is_member_of(x.family_id), false) then raise exception 'Not allowed'; end if;
  if a.status = 'submitted' then raise exception 'You have already sent your answers'; end if;
  if x.closed then raise exception 'This form is closed'; end if;
  -- Keep only answers to questions on the form, each in the shape its kind expects.
  for q in select * from jsonb_array_elements(x.questions) loop
    v := answers_ -> (q ->> 'id');
    if v is null or v = 'null'::jsonb then
      null;
    elsif q ->> 'kind' = 'multi' and jsonb_typeof(v) = 'array' then
      clean := clean || jsonb_build_object(q ->> 'id', (select coalesce(jsonb_agg(o), '[]') from jsonb_array_elements_text(v) o where to_jsonb(o) <@ (q -> 'options')));
    elsif q ->> 'kind' = 'scale' and jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 1 and 10 then
      clean := clean || jsonb_build_object(q ->> 'id', v);
    elsif q ->> 'kind' = 'yesno' and jsonb_typeof(v) = 'boolean' then
      clean := clean || jsonb_build_object(q ->> 'id', v);
    elsif q ->> 'kind' = 'choice' and jsonb_typeof(v) = 'string' and v <@ (q -> 'options') then
      clean := clean || jsonb_build_object(q ->> 'id', v);
    elsif q ->> 'kind' = 'date' and jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^\d{4}-\d{2}-\d{2}$' then
      clean := clean || jsonb_build_object(q ->> 'id', v);
    elsif q ->> 'kind' in ('short', 'long') and jsonb_typeof(v) = 'string' then
      clean := clean || jsonb_build_object(q ->> 'id', left(v #>> '{}', case when q ->> 'kind' = 'short' then 400 else 8000 end));
    end if;
    if submit and (q ->> 'required')::boolean and (clean -> (q ->> 'id') is null
        or clean -> (q ->> 'id') in ('""'::jsonb, '[]'::jsonb) or trim(clean ->> (q ->> 'id')) = '') then missing := missing + 1; end if;
  end loop;
  if missing > 0 then raise exception '% required question% still to answer', missing, case when missing = 1 then ' is' else 's are' end; end if;
  update form_answers set answers = clean, status = case when submit then 'submitted' else 'started' end,
    updated_at = now(), submitted_at = case when submit then now() else null end
  where send_id = sid and user_id = auth.uid();
  if submit then
    perform notify(coalesce(x.sent_by, (select advisor_id from families where id = x.family_id)), auth.uid(), 'form',
      name_of(auth.uid()) || ' has answered: ' || x.title, x.family_id, '/family/forms', '/advisor/forms');
  end if;
end $$;

-- Download my information (A8) includes my forms and answers.
create function export_my_forms() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', x.title, 'questions', x.questions, 'answers', a.answers, 'status', a.status, 'submitted_at', a.submitted_at)), '[]')
  from form_answers a join form_sends x on x.id = a.send_id where a.user_id = auth.uid()
$$;

revoke execute on function clean_questions(jsonb), can_read_send(uuid), save_form(uuid, text, text, jsonb), archive_form(uuid, boolean),
  staff_forms(), send_form(uuid, uuid, uuid[], date, text, boolean), close_form_send(uuid, boolean),
  form_sends_for(uuid, uuid, boolean), my_forms(), save_form_answers(uuid, jsonb, boolean), export_my_forms() from public, anon;
grant execute on function save_form(uuid, text, text, jsonb), archive_form(uuid, boolean), staff_forms(),
  send_form(uuid, uuid, uuid[], date, text, boolean), close_form_send(uuid, boolean), form_sends_for(uuid, uuid, boolean),
  my_forms(), save_form_answers(uuid, jsonb, boolean), export_my_forms() to authenticated;
