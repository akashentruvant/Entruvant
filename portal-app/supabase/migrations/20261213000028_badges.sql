-- 0028: Academy badges and member profiles.
-- A member earns a course's badge when they have completed every lesson in it. The badge is kept
-- even if a lesson is added later. A profile shows the member's name, a short line about them and
-- their badges. Their own family and their advisor see it; other Entruvant families see it only if
-- the member chooses (for the community, when it opens). Both tables are closed: functions only.

create table course_badges (
  user_id uuid not null references profiles on delete cascade,
  course_id uuid not null references courses on delete cascade,
  family_id uuid not null references families on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
create table member_profiles (
  user_id uuid primary key references profiles on delete cascade,
  about text not null default '' check (length(about) <= 280),
  public boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table course_badges enable row level security;
alter table member_profiles enable row level security;
revoke all on course_badges, member_profiles from anon, authenticated;

-- Award the badge when the last lesson of a course is completed.
create function award_badge() returns trigger language plpgsql security definer set search_path = public as $$
declare cid uuid := (select course_id from lessons where id = new.lesson_id);
begin
  if cid is not null
     and (select count(*) from lessons where course_id = cid) > 0
     and not exists (select 1 from lessons l where l.course_id = cid
                     and not exists (select 1 from lesson_progress p where p.lesson_id = l.id and p.user_id = new.user_id)) then
    insert into course_badges (user_id, course_id, family_id) values (new.user_id, cid, new.family_id)
    on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function award_badge() from public, anon, authenticated;
create trigger award_badge after insert or update on lesson_progress for each row execute function award_badge();

-- Courses already finished before badges existed.
insert into course_badges (user_id, course_id, family_id, earned_at)
select p.user_id, l.course_id, (array_agg(p.family_id))[1], max(p.completed_at)
from lesson_progress p join lessons l on l.id = p.lesson_id
group by p.user_id, l.course_id
having count(distinct p.lesson_id) = (select count(*) from lessons x where x.course_id = l.course_id)
on conflict do nothing;

-- Who may see a member's profile: themselves, their family, their advisor; other families only if the member chose.
create function can_see_profile(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p where p.id = uid and p.role = 'family' and p.status = 'active' and (
      p.id = auth.uid() and mfa_ok()
      or p.family_id = my_family_id()
      or is_advisor_of(p.family_id)
      or (my_family_id() is not null and coalesce((select public from member_profiles m where m.user_id = uid), false))
    ))
$$;
revoke execute on function can_see_profile(uuid) from public, anon;

create function member_profile(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; close_ boolean;
begin
  if not can_see_profile(uid) then raise exception 'Not allowed'; end if;
  select * into p from profiles where id = uid;
  close_ := p.family_id = my_family_id() or is_advisor_of(p.family_id);
  return jsonb_build_object(
    'id', p.id, 'name', p.name,
    'relation', case when close_ then p.relation end,
    'about', coalesce((select about from member_profiles where user_id = uid), ''),
    'public', case when close_ then coalesce((select public from member_profiles where user_id = uid), false) end,
    'badges', coalesce((select jsonb_agg(jsonb_build_object('courseId', c.id, 'title', c.title, 'stage', c.stage, 'earnedAt', b.earned_at) order by b.earned_at)
                        from course_badges b join courses c on c.id = b.course_id where b.user_id = uid), '[]'::jsonb));
end $$;
revoke execute on function member_profile(uuid) from public, anon;

create function save_my_profile(about_ text, public_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if my_family_id() is null then raise exception 'Only family members have a profile'; end if;
  if length(coalesce(about_, '')) > 280 then raise exception 'Keep it to 280 characters'; end if;
  insert into member_profiles (user_id, about, public) values (auth.uid(), coalesce(trim(about_), ''), coalesce(public_, false))
  on conflict (user_id) do update set about = excluded.about, public = excluded.public, updated_at = now();
end $$;
revoke execute on function save_my_profile(text, boolean) from public, anon;

-- Badges for each member of a family, for the advisor's Academy view.
create function family_badges(fid uuid) returns table (user_id uuid, name text, course_id uuid, title text, earned_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.user_id, p.name, c.id, c.title, b.earned_at
  from course_badges b join profiles p on p.id = b.user_id join courses c on c.id = b.course_id
  where b.family_id = fid and (fid = my_family_id() or is_advisor_of(fid))
  order by b.earned_at
$$;
revoke execute on function family_badges(uuid) from public, anon;
grant execute on function member_profile(uuid), save_my_profile(text, boolean), family_badges(uuid), can_see_profile(uuid) to authenticated;
