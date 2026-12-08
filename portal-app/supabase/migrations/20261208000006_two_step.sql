-- Two-step verification (authenticator app) and password reset.
--
-- Enforced by the database, not the screens:
--   * Entruvant staff (advisors) must always have verified a code this session (aal2).
--   * Anyone else who has switched two-step on must have verified a code this session.
--   * Until then a signed-in person can read their own profile (so the app knows who they
--     are and what to ask for) and nothing else: every other table answers with nothing.

alter type audit_action add value if not exists 'reset_password';

create function mfa_ok() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not (
        exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
        or exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'advisor')
      )
$$;
grant execute on function mfa_ok() to authenticated;

-- The helpers every rule uses now include the check, so functions built on them are covered too.
create or replace function me() returns profiles language sql stable security definer set search_path = public as
$$ select * from profiles where id = auth.uid() and status = 'active' and mfa_ok() $$;
create or replace function my_role() returns user_role language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and status = 'active' and mfa_ok() $$;
create or replace function my_family_id() returns uuid language sql stable security definer set search_path = public as
$$ select family_id from profiles where id = auth.uid() and status = 'active' and mfa_ok() $$;
create or replace function my_partner_id() returns uuid language sql stable security definer set search_path = public as
$$ select partner_id from profiles where id = auth.uid() and status = 'active' and mfa_ok() $$;
create or replace function is_advisor_of(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select mfa_ok() and exists (select 1 from families f join profiles p on p.id = f.advisor_id
                  where f.id = fid and p.id = auth.uid() and p.role = 'advisor' and p.status = 'active') $$;

-- And a blanket rule on every table, for rules that check auth.uid() directly
-- (for example "your own answers"). Restrictive rules must pass in addition to the normal ones.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and rowsecurity and tablename <> 'profiles' loop
    execute format('create policy two_step on %I as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()))', t);
  end loop;
end $$;
create policy two_step on profiles as restrictive for all to authenticated
  using ((select mfa_ok()) or id = auth.uid()) with check ((select mfa_ok()));
create policy two_step on storage.objects as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

-- Password reset requests, for rate limiting. Server only.
create table password_reset_requests (
  email text primary key,
  last_at timestamptz not null default now()
);
alter table password_reset_requests enable row level security;
revoke all on password_reset_requests from anon, authenticated;
grant all on password_reset_requests to service_role;
