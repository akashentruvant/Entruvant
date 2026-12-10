-- 0055 The Ops lead may add a task about any family, not only the families they advise.
-- Operations already sees every family's name and hours (0025, 0051); this lets them set work for a family from the New task form.
-- Advisers still add tasks only for their own families. Once the task exists, its creator reads and updates it as before.
create function can_add_family_task(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select is_advisor_of(fid) or is_ops() $$;
revoke execute on function can_add_family_task(uuid) from public, anon;
grant execute on function can_add_family_task(uuid) to authenticated;

drop policy tasks_staff_insert on tasks;
create policy tasks_staff_insert on tasks for insert with check (
  created_by = auth.uid() and (
    (family_id is null and is_staff())
    or (family_id is not null and can_add_family_task(family_id))
  )
);
