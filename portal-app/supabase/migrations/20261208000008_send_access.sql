-- "Send access" from a HubSpot deal: the family is created and linked to the deal in one step.
-- The sales deal stays where it is (source_deal_id); the family's own "Family Journey" deal is
-- created by hubspot-sync as for any family, against the same HubSpot company.

alter table hubspot_links add column source_deal_id text unique;

-- Server only. One transaction, so hubspot-sync never sees the family before its link exists.
create or replace function create_family_from_deal(p_name text, p_advisor uuid, p_company text, p_deal text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if exists (select 1 from hubspot_links where source_deal_id = p_deal) then
    raise exception 'This deal already has a family in the portal.';
  end if;
  insert into families (name, advisor_id) values (trim(p_name), p_advisor) returning id into fid;
  insert into hubspot_links (family_id, company_id, source_deal_id) values (fid, p_company, p_deal);
  return fid;
end $$;
revoke all on function create_family_from_deal(text, uuid, text, text) from public, anon, authenticated;
grant execute on function create_family_from_deal(text, uuid, text, text) to service_role;
