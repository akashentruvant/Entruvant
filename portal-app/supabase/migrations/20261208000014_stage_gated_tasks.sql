-- Families see tasks only up to the stage they are in (entruvant.com: "Each stage is paid in full
-- before it begins. You only ever pay for the stage you are in."). Earlier stages stay visible:
-- they are paid for. A task with no stage (a member's own task) is always visible to them.
-- The team sees everything, so advisors can prepare a later stage before the family reaches it.

create function family_stage(fid uuid) returns journey_stage language sql stable security definer set search_path = public as
$$ select stage from families where id = fid $$;

-- Reached: the task belongs to the family's current stage or an earlier one.
create function stage_reached(fid uuid, s journey_stage) returns boolean language sql stable security definer set search_path = public as
$$ select s is null or s <= family_stage(fid) $$;

drop policy tasks_read on tasks;
create policy tasks_read on tasks for select using (
  (family_id is not null and is_advisor_of(family_id))
  or (is_staff() and (family_id is null or assignee_id = auth.uid() or created_by = auth.uid()))
  or (visibility = 'family' and is_member_of(family_id) and stage_reached(family_id, stage))
);
drop policy tasks_member_update on tasks;
create policy tasks_member_update on tasks for update
  using (visibility = 'family' and is_member_of(family_id) and stage_reached(family_id, stage) and (assignee_id is null or assignee_id = auth.uid()))
  with check (visibility = 'family' and is_member_of(family_id));

create or replace function can_see_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks t where t.id = tid and (
     (t.family_id is not null and is_advisor_of(t.family_id))
     or (is_staff() and (t.family_id is null or t.assignee_id = auth.uid() or t.created_by = auth.uid()))
     or (t.visibility = 'family' and is_member_of(t.family_id) and stage_reached(t.family_id, t.stage)))) $$;
create or replace function can_work_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks t where t.id = tid and (
     (t.family_id is not null and is_advisor_of(t.family_id))
     or (is_staff() and (t.family_id is null or t.assignee_id = auth.uid() or t.created_by = auth.uid()))
     or (t.visibility = 'family' and is_member_of(t.family_id) and stage_reached(t.family_id, t.stage)
         and (t.assignee_id is null or t.assignee_id = auth.uid())))) $$;

-- Members cannot move a task's stage (it is in the guarded columns), nor add one for a later stage.
create function tasks_member_stage_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if my_role() = 'family' and not stage_reached(new.family_id, new.stage) then
    raise exception 'That stage has not started yet.';
  end if;
  return new;
end $$;
create trigger tasks_member_stage_guard before insert on tasks for each row execute function tasks_member_stage_guard();
