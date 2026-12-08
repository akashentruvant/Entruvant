-- Three sharing levels per answer, as the scoping document requires:
--   'me'      only the person who wrote it; not even their advisor
--   'advisor' the person and their advisor (the default)
--   'family'  the person, their advisor and their family
-- Replaces the old share_with_family yes/no, which always showed the advisor.

alter table answers add column shared_with text not null default 'advisor'
  check (shared_with in ('me', 'advisor', 'family'));
update answers set shared_with = case when share_with_family then 'family' else 'advisor' end;

drop policy answers_read on answers;
alter table answers drop column share_with_family;

create policy answers_read on answers for select using (
  user_id = auth.uid() or (shared_with = 'family' and is_member_of(family_id))
);

-- Advisors still read only through this logged function, and never see 'me' answers.
create or replace function advisor_answers(fid uuid) returns setof answers language plpgsql security definer set search_path = public as $$
begin
  if not is_advisor_of(fid) then raise exception 'access denied'; end if;
  perform log_event(fid, 'viewed_answers');
  return query select * from answers where family_id = fid and shared_with <> 'me';
end $$;
