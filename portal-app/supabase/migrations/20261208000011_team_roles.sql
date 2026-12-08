-- Each Entruvant team member has a role: Ops & Tech, Giving, Sales & Relationships, Delivery.
-- A role chooses the staff member's home page; it does not change what they may see or do.
-- (Decided 8 Dec 2026: same access for all four, so anyone can cover for anyone.)

create type team_role as enum ('ops', 'giving', 'sales', 'delivery');
alter table profiles add column team_role team_role;
alter table profiles add constraint team_role_staff_only check (team_role is null or role = 'advisor');

update profiles set team_role = 'ops' where email = 'akash@entruvant.com';
update profiles set team_role = 'giving' where email = 'lawrence@entruvant.com';
update profiles set team_role = 'sales' where email = 'heath@entruvant.com';
update profiles set team_role = 'delivery' where email = 'bob@entruvant.com';

-- The team, for staff only: who, which role, whether two-step is on, and when they last signed in.
-- Staff cannot read each other's profiles directly; this returns only these columns.
create function team() returns table (id uuid, name text, email text, team_role team_role, status text, two_step boolean, last_sign_in timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if my_role() is distinct from 'advisor' then raise exception 'access denied'; end if;
  return query
    select p.id, p.name, p.email, p.team_role, p.status,
      exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
      (select max(e.at) from audit_events e where e.actor_id = p.id and e.action = 'signed_in')
    from profiles p where p.role = 'advisor' order by p.name;
end $$;
revoke all on function team() from public, anon;
grant execute on function team() to authenticated;
