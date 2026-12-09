-- B8 Admin console. For Entruvant's Ops lead (team_role 'ops'), with two-step, and nobody else.
--
-- What an admin can do, all through the functions below (no new table rights for anyone):
--   * see every family's name, stage, advisor, partner, member counts and last activity
--     (never answers, messages, documents or giving: the same rule as for any advisor)
--   * move a family to another advisor, or another stage
--   * see every account, switch an account off (it loses all access at once) and back on
--   * add and rename partners and charities
--   * read the access log across all families, plus a log of their own admin actions
--   * delete a family whose name starts with "TEST", with everything in it
-- Every admin action is written to admin_log, which only admins can read and nobody can change.

-- Accounts can be switched off. Every access rule already requires status = 'active'.
alter table profiles drop constraint if exists profiles_status_check;
alter table profiles add constraint profiles_status_check check (status in ('invited', 'active', 'disabled'));
alter table profiles add column status_before_disable text check (status_before_disable in ('invited', 'active'));

-- A switched-off account stays off: accepting an old invitation cannot turn it back on.
create function profiles_disabled_guard() returns trigger language plpgsql as $$
begin
  if old.status = 'disabled' and new.status <> 'disabled' and coalesce(current_setting('app.admin_enable', true), '') <> 'on' then
    raise exception 'This account has been switched off.';
  end if;
  return new;
end $$;
create trigger profiles_disabled_guard before update of status on profiles for each row execute function profiles_disabled_guard();

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and exists (select 1 from profiles where id = auth.uid() and team_role = 'ops' and status = 'active') $$;
grant execute on function is_admin() to authenticated;

create table admin_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid references profiles on delete set null,
  action text not null,
  target text not null,
  detail text
);
alter table admin_log enable row level security;
revoke all on admin_log from authenticated, anon;
grant all on admin_log to service_role;

create function admin_check() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only the Ops lead can do this.'; end if;
end $$;

create function admin_note(a text, t text, d text default null) returns void language sql security definer set search_path = public as
$$ insert into admin_log (actor_id, action, target, detail) values (auth.uid(), a, t, d) $$;
revoke execute on function admin_note(text, text, text), admin_check() from public, anon, authenticated;

-- ---------- reading

create function admin_families() returns table (
  id uuid, name text, stage journey_stage, advisor_id uuid, advisor_name text, giving_advisor_id uuid,
  partner_id uuid, partner_name text, created_at timestamptz, members int, active_members int, last_active timestamptz, is_test boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_check();
  return query
    select f.id, f.name, f.stage, f.advisor_id, a.name, f.giving_advisor_id, f.partner_id, pt.name, f.created_at,
      (select count(*)::int from profiles p where p.family_id = f.id),
      (select count(*)::int from profiles p where p.family_id = f.id and p.status = 'active'),
      (select max(u.at) from usage_events u where u.family_id = f.id),
      f.name ~* '^test\M'
    from families f left join profiles a on a.id = f.advisor_id left join partners pt on pt.id = f.partner_id
    order by f.created_at desc;
end $$;

create function admin_people() returns table (
  id uuid, name text, email text, role user_role, status text, team_role team_role, relation text,
  family_id uuid, family_name text, partner_id uuid, partner_name text, charity_id uuid, charity_name text, last_sign_in timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_check();
  return query
    select p.id, p.name, p.email, p.role, p.status, p.team_role, p.relation, p.family_id, f.name, p.partner_id, pt.name, p.charity_id, c.name,
      (select max(e.at) from audit_events e where e.actor_id = p.id and e.action = 'signed_in')
    from profiles p left join families f on f.id = p.family_id left join partners pt on pt.id = p.partner_id left join charities c on c.id = p.charity_id
    order by p.role, p.name;
end $$;

create function admin_orgs() returns table (kind text, id uuid, name text, people int, families int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_check();
  return query
    select 'partner', pt.id, pt.name, (select count(*)::int from profiles p where p.partner_id = pt.id), (select count(*)::int from families f where f.partner_id = pt.id) from partners pt
    union all
    select 'charity', c.id, c.name, (select count(*)::int from profiles p where p.charity_id = c.id), 0 from charities c
    order by 1, 3;
end $$;

-- The access log across all families, and the admin log, newest first.
create function admin_audit(max_rows int default 300) returns table (at timestamptz, source text, actor_name text, action text, family_name text, target text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_check();
  return query
    select * from (
      select e.at, 'access'::text, a.name, e.action::text, f.name, e.target
      from audit_events e left join profiles a on a.id = e.actor_id left join families f on f.id = e.family_id
      union all
      select l.at, 'admin'::text, a.name, l.action, null::text, l.target || coalesce(': ' || l.detail, '')
      from admin_log l left join profiles a on a.id = l.actor_id
    ) x order by 1 desc limit least(greatest(max_rows, 1), 2000);
end $$;

-- ---------- changing

create function admin_set_advisor(fid uuid, uid uuid) returns void language plpgsql security definer set search_path = public as $$
declare fam text; who text;
begin
  perform admin_check();
  select name into who from profiles where id = uid and role = 'advisor' and status = 'active';
  if who is null then raise exception 'Choose an active member of the team.'; end if;
  update families set advisor_id = uid where id = fid returning name into fam;
  if fam is null then raise exception 'No such family.'; end if;
  perform admin_note('changed advisor', fam, who);
end $$;

create function admin_set_stage(fid uuid, s journey_stage) returns void language plpgsql security definer set search_path = public as $$
declare fam text;
begin
  perform admin_check();
  update families set stage = s where id = fid returning name into fam;
  if fam is null then raise exception 'No such family.'; end if;
  perform admin_note('changed stage', fam, s::text);
end $$;

create function admin_set_account(uid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  perform admin_check();
  if uid = auth.uid() then raise exception 'You cannot switch off your own account.'; end if;
  select * into p from profiles where id = uid;
  if p.id is null then raise exception 'No such account.'; end if;
  if not on_ and p.status <> 'disabled' then
    update profiles set status = 'disabled', status_before_disable = p.status where id = uid;
    update invitations set accepted_at = coalesce(accepted_at, now()) where user_id = uid; -- old invitation links stop working
    perform admin_note('switched off account', p.name, p.email);
  elsif on_ and p.status = 'disabled' then
    perform set_config('app.admin_enable', 'on', true);
    update profiles set status = coalesce(status_before_disable, 'invited'), status_before_disable = null where id = uid;
    perform set_config('app.admin_enable', '', true);
    perform admin_note('switched on account', p.name, p.email);
  end if;
end $$;

create function admin_save_org(kind text, oid uuid, nm text) returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid; n text := trim(nm);
begin
  perform admin_check();
  if n is null or length(n) = 0 or length(n) > 120 then raise exception 'Give it a name.'; end if;
  if kind = 'partner' then
    if oid is null then insert into partners (name) values (n) returning id into rid;
    else update partners set name = n where id = oid returning id into rid; end if;
  elsif kind = 'charity' then
    if oid is null then insert into charities (name) values (n) returning id into rid;
    else update charities set name = n where id = oid returning id into rid; end if;
  else raise exception 'Unknown kind.'; end if;
  if rid is null then raise exception 'Not found.'; end if;
  perform admin_note(case when oid is null then 'added ' else 'renamed ' end || kind, n);
  return rid;
end $$;

-- Only families named "TEST ...": real families leave through a deletion request, never from here.
create function admin_delete_test_family(fid uuid) returns void language plpgsql security definer set search_path = public as $$
declare fam text; people uuid[];
begin
  perform admin_check();
  select name into fam from families where id = fid;
  if fam is null then raise exception 'No such family.'; end if;
  if fam !~* '^test\M' then raise exception 'Only test families (named "TEST ...") can be deleted here.'; end if;
  select coalesce(array_agg(id), '{}') into people from profiles where family_id = fid and role = 'family';
  delete from storage.objects where bucket_id = 'documents' and name like fid::text || '/%';
  delete from task_comments where author_id = any(people);
  delete from lesson_progress where family_id = fid;
  delete from answers where family_id = fid;
  delete from ratings where family_id = fid;
  delete from messages where family_id = fid;
  delete from tasks where family_id = fid;
  delete from documents where family_id = fid;
  delete from audit_events where family_id = fid or actor_id = any(people);
  delete from invitations where user_id = any(people);
  delete from notifications where user_id = any(people);
  update deletion_requests set user_id = null where user_id = any(people);
  delete from profiles where id = any(people);
  delete from auth.users where id = any(people);
  delete from families where id = fid;
  perform admin_note('deleted test family', fam, array_length(people, 1)::text || ' people');
end $$;

revoke execute on function admin_families(), admin_people(), admin_orgs(), admin_audit(int), admin_set_advisor(uuid, uuid),
  admin_set_stage(uuid, journey_stage), admin_set_account(uuid, boolean), admin_save_org(text, uuid, text), admin_delete_test_family(uuid) from public, anon;
grant execute on function admin_families(), admin_people(), admin_orgs(), admin_audit(int), admin_set_advisor(uuid, uuid),
  admin_set_stage(uuid, journey_stage), admin_set_account(uuid, boolean), admin_save_org(text, uuid, text), admin_delete_test_family(uuid) to authenticated;
