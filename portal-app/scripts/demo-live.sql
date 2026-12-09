with a as (select id from profiles where role='advisor' and team_role='ops' and name ilike 'Akash%'),
p as (select id from partners where name='TEST Demo Partner'),
c as (select id from charities where name='TEST Demo Charity'),
f as (select id from families where name='TEST Hartley family'),
w as (insert into partner_workspaces (partner_id, lead_id, opportunity, agreement)
  select p.id, a.id, 'A demonstration partnership. Families introduced by the partner walk the Entruvant journey together, and the partner sees where each family is without seeing what they say.',
  '[{"heading":"What each side does","text":"The partner introduces families; Entruvant guides them."},{"heading":"Privacy","text":"The partner sees stages and totals, never what a family says."}]'::jsonb
  from p, a on conflict (partner_id) do nothing returning partner_id),
pl as (insert into partner_plan_items (partner_id, title, owner, created_by)
  select p.id, t.title, t.owner, a.id from p, a, (values ('Agree the first cohort dates','entruvant'),('Introduce three families','partner')) t(title, owner)
  where not exists (select 1 from partner_plan_items x where x.partner_id = p.id) returning id),
g as (insert into charity_gifts (charity_id, family_id, kind, purpose, created_by)
  select c.id, f.id, 'pledge', 'Winter shelter beds', a.id from c, f, a
  where not exists (select 1 from charity_gifts x where x.charity_id = c.id) returning id),
v as (insert into volunteer_slots (charity_id, title, starts_at, ends_at, place, spots)
  select c.id, 'Serve the evening meal', date_trunc('day', now()) + interval '7 days 18 hours', date_trunc('day', now()) + interval '7 days 21 hours', 'Main hall', 4 from c
  where not exists (select 1 from volunteer_slots x where x.charity_id = c.id) returning id)
select (select count(*) from a) akash, (select count(*) from p) partner, (select count(*) from c) charity, (select count(*) from f) family,
  (select count(*) from w) ws, (select count(*) from pl) plan, (select count(*) from g) gifts, (select count(*) from v) slots;
