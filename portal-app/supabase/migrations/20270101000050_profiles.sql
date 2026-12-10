-- 0050: A profile for everyone (B22). Every person in the portal (family members, the team, partners and
-- charities) has a profile card: a photograph, a title, a line in their own words, where they are and their
-- local time, working hours, a status ("Travelling until Friday") and, for those close to them, a phone number.
--
-- Who sees a card:
--   * themselves;
--   * a team member's card: anyone signed in (families and partners should know who they work with);
--   * a family member's card: their own family and the team; other families only if the member made it public;
--   * a partner's or charity's person: their own organisation and the team.
-- Phone, email, location and working hours are shown only to those close: themselves, the same family or
-- organisation, and the team. Other families who can see a public profile see the name, photograph, title,
-- line about them and badges, nothing else.
--
-- Photographs live in a private bucket, one folder per person; the app shrinks each to 400 pixels and removes
-- its hidden details (such as where it was taken) before upload. They are fetched through short-lived links.

alter table member_profiles
  add column title text not null default '' check (length(title) <= 80),
  add column location text not null default '' check (length(location) <= 80),
  add column timezone text not null default '' check (length(timezone) <= 64),
  add column phone text not null default '' check (length(phone) <= 40),
  add column working_hours text not null default '' check (length(working_hours) <= 80),
  add column pronouns text not null default '' check (length(pronouns) <= 30),
  add column status text not null default '' check (length(status) <= 60),
  add column status_until date,
  add column photo_path text check (photo_path is null or length(photo_path) <= 200);

-- Who may see a card at all.
create function can_see_card(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p where p.id = uid and (
      p.id = auth.uid() and mfa_ok()
      or (p.status = 'active' and (
        (p.role = 'advisor' and exists (select 1 from profiles me where me.id = auth.uid() and me.status = 'active') and mfa_ok())
        or (p.role = 'family' and (can_see_profile(uid) or is_staff()))
        or (p.role = 'partner' and (p.partner_id = my_partner_id() or is_staff()))
        or (p.role = 'charity' and (p.charity_id = my_charity_id() or is_staff()))
      ))
    ))
$$;
revoke execute on function can_see_card(uuid) from public, anon;

-- Close: may see contact details. Themselves, the same family or organisation, and the team.
create function card_close(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p where p.id = uid and (
      p.id = auth.uid()
      or is_staff()
      or (p.role = 'family' and p.family_id = my_family_id())
      or (p.role = 'partner' and p.partner_id = my_partner_id())
      or (p.role = 'charity' and p.charity_id = my_charity_id())
      -- A family's own advisor.
      or (p.role = 'advisor' and p.status = 'active' and exists (select 1 from families f where f.id = my_family_id() and f.advisor_id = p.id))
    ))
$$;
revoke execute on function card_close(uuid) from public, anon;

create function profile_card(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; m member_profiles; close_ boolean; staff_ boolean := is_staff(); live_status boolean;
begin
  if not can_see_card(uid) then raise exception 'Not allowed'; end if;
  select * into p from profiles where id = uid;
  select * into m from member_profiles where user_id = uid;
  close_ := card_close(uid);
  live_status := coalesce(m.status, '') <> '' and (m.status_until is null or m.status_until >= current_date);
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'role', p.role, 'teamRole', p.team_role,
    'relation', case when close_ then p.relation end,
    'title', coalesce(m.title, ''), 'about', coalesce(m.about, ''), 'pronouns', coalesce(m.pronouns, ''),
    'photoPath', m.photo_path,
    'status', case when live_status then m.status else '' end,
    'statusUntil', case when live_status then m.status_until end,
    'timezone', case when close_ or p.role = 'advisor' then coalesce(m.timezone, '') else '' end,
    'location', case when close_ then coalesce(m.location, '') else '' end,
    'workingHours', case when close_ or p.role = 'advisor' then coalesce(m.working_hours, '') else '' end,
    'phone', case when close_ then coalesce(m.phone, '') else '' end,
    'email', case when close_ or p.role = 'advisor' then p.email end,
    'public', case when p.id = auth.uid() then coalesce(m.public, false) end,
    'org', case
      when p.role = 'family' and (close_ or staff_) then (select name from families where id = p.family_id)
      when p.role = 'partner' then (select name from partners where id = p.partner_id)
      when p.role = 'charity' then (select name from charities where id = p.charity_id)
      when p.role = 'advisor' then 'Entruvant' end,
    'familyId', case when p.role = 'family' and (close_ or staff_) then p.family_id end,
    'badges', case when p.role = 'family' then coalesce((
      select jsonb_agg(jsonb_build_object('courseId', c.id, 'title', c.title, 'stage', c.stage, 'earnedAt', b.earned_at) order by b.earned_at)
      from course_badges b join courses c on c.id = b.course_id where b.user_id = uid), '[]'::jsonb) else '[]'::jsonb end,
    -- For the team looking at a colleague: how many families they advise and how many open tasks they hold.
    'advises', case when staff_ and p.role = 'advisor' then (select count(*) from families f where f.advisor_id = uid) end,
    'openTasks', case when staff_ and p.role = 'advisor' then (select count(*) from tasks t where t.assignee_id = uid and not t.done) end
  );
end $$;
revoke execute on function profile_card(uuid) from public, anon;

create function save_my_card(card jsonb) returns void language plpgsql security definer set search_path = public as $$
declare me profiles; tz text := trim(coalesce(card ->> 'timezone', '')); until_ date;
begin
  select * into me from profiles where id = auth.uid() and status = 'active';
  if me.id is null or not mfa_ok() then raise exception 'Not allowed'; end if;
  if tz <> '' and not exists (select 1 from pg_timezone_names where name = tz) then raise exception 'That time zone is not recognised.'; end if;
  if length(trim(coalesce(card ->> 'about', ''))) > 280 then raise exception 'Keep the line about you to 280 characters.'; end if;
  begin until_ := nullif(card ->> 'statusUntil', '')::date; exception when others then raise exception 'That date is not valid.'; end;
  insert into member_profiles as x (user_id, about, public, title, location, timezone, phone, working_hours, pronouns, status, status_until)
  values (me.id,
    trim(coalesce(card ->> 'about', '')),
    me.role = 'family' and coalesce((card ->> 'public')::boolean, false),
    left(trim(coalesce(card ->> 'title', '')), 80), left(trim(coalesce(card ->> 'location', '')), 80), tz,
    left(trim(coalesce(card ->> 'phone', '')), 40), left(trim(coalesce(card ->> 'workingHours', '')), 80),
    left(trim(coalesce(card ->> 'pronouns', '')), 30), left(trim(coalesce(card ->> 'status', '')), 60), until_)
  on conflict (user_id) do update set about = excluded.about, public = excluded.public, title = excluded.title, location = excluded.location,
    timezone = excluded.timezone, phone = excluded.phone, working_hours = excluded.working_hours, pronouns = excluded.pronouns,
    status = excluded.status, status_until = excluded.status_until, updated_at = now();
end $$;
revoke execute on function save_my_card(jsonb) from public, anon;

-- The photograph: a file in your own folder of the avatars bucket, or none.
create function set_my_photo(path text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and status = 'active') or not mfa_ok() then raise exception 'Not allowed'; end if;
  if path is not null and (split_part(path, '/', 1) <> auth.uid()::text or path !~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$') then
    raise exception 'That photograph is not in your folder.';
  end if;
  insert into member_profiles (user_id, photo_path) values (auth.uid(), path)
  on conflict (user_id) do update set photo_path = excluded.photo_path, updated_at = now();
end $$;
revoke execute on function set_my_photo(text) from public, anon;

-- Photographs for a list of people (avatars in lists), only for those the caller may see.
create function people_photos(uids uuid[]) returns table (user_id uuid, photo_path text) language sql stable security definer set search_path = public as $$
  select m.user_id, m.photo_path from member_profiles m
  where m.user_id = any(uids[1:200]) and m.photo_path is not null and can_see_card(m.user_id)
$$;
revoke execute on function people_photos(uuid[]) from public, anon;

create function export_my_profile() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select to_jsonb(m) - 'user_id' from member_profiles m where m.user_id = auth.uid()), '{}'::jsonb)
$$;
revoke execute on function export_my_profile() from public, anon;

grant execute on function can_see_card(uuid), card_close(uuid), profile_card(uuid), save_my_card(jsonb), set_my_photo(text),
  people_photos(uuid[]), export_my_profile() to authenticated;

-- ------------------------------------------------------------------ the photographs

insert into storage.buckets (id, name, public, file_size_limit) values ('avatars', 'avatars', false, 2 * 1024 * 1024) on conflict (id) do nothing;

-- Upload, replace or remove only in your own folder. See a photograph only where you may see the person's card.
create policy avatars_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'avatars' and public.storage_family(name) = auth.uid()
);
create policy avatars_delete on storage.objects for delete to authenticated using (
  bucket_id = 'avatars' and public.storage_family(name) = auth.uid()
);
create policy avatars_read on storage.objects for select to authenticated using (
  bucket_id = 'avatars' and public.can_see_card(public.storage_family(name))
);
