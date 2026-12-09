-- 0029: a person may share a document written for them with their family.
-- A document for one member (0026) is seen by them and the advisor only. The member, and only the
-- member, can now choose to share it with the rest of their family, and take that back later.
-- The advisor cannot share it for them. The family is told when it is shared, never what it says.

alter type audit_action add value if not exists 'shared_document';
alter type audit_action add value if not exists 'unshared_document';

alter table documents add column shared_with_family boolean not null default false;

-- Only share_my_document may change the flag; the advisor's own edits cannot.
create function document_share_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.shared_with_family is distinct from old.shared_with_family
     and coalesce(current_setting('app.sharing_document', true), '') <> 'on' then
    raise exception 'Only the person a document is for can share it with their family.';
  end if;
  if new.for_user_id is null and new.shared_with_family then
    new.shared_with_family := false;
  end if;
  return new;
end $$;
revoke execute on function document_share_guard() from public, anon, authenticated;
create trigger documents_share_guard before update on documents for each row execute function document_share_guard();

drop policy documents_read on documents;
create policy documents_read on documents for select using (
  is_advisor_of(family_id)
  or (is_member_of(family_id) and (
    author_id = auth.uid()
    or (status <> 'draft' and audience = 'family'
        and (for_user_id is null or for_user_id = auth.uid() or shared_with_family))))
);

create or replace function record_document_view(doc uuid) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = doc;
  if d.id is null or not (is_advisor_of(d.family_id) or (is_member_of(d.family_id) and (d.author_id = auth.uid()
      or (d.status <> 'draft' and d.audience = 'family' and (d.for_user_id is null or d.for_user_id = auth.uid() or d.shared_with_family))))) then
    raise exception 'access denied';
  end if;
  perform log_event(d.family_id, 'viewed_document', d.title, d.id);
end $$;

create function share_my_document(doc uuid, share boolean) returns void language plpgsql security definer set search_path = public as $$
declare d documents; m record;
begin
  select * into d from documents where id = doc;
  if d.id is null or d.for_user_id is distinct from auth.uid() or my_family_id() is distinct from d.family_id then
    raise exception 'Only the person a document is for can share it.';
  end if;
  if d.status <> 'published' then raise exception 'This document is not ready yet.'; end if;
  if d.shared_with_family = share then return; end if;
  perform set_config('app.sharing_document', 'on', true);
  update documents set shared_with_family = share where id = doc;
  perform set_config('app.sharing_document', '', true);
  perform log_event(d.family_id, (case when share then 'shared_document' else 'unshared_document' end)::audit_action, d.title, d.id);
  if share then
    for m in select id from profiles where family_id = d.family_id and role = 'family' and status = 'active' and id <> auth.uid() loop
      perform notify(m.id, auth.uid(), 'document', name_of(auth.uid()) || ' shared a document with the family: ' || d.title,
        d.family_id, '/family/documents', '/advisor/families/' || d.family_id || '?tab=documents');
    end loop;
    perform notify((select advisor_id from families where id = d.family_id), auth.uid(), 'document',
      name_of(auth.uid()) || ' shared a document with their family: ' || d.title,
      d.family_id, '/family/documents', '/advisor/families/' || d.family_id || '?tab=documents');
  end if;
end $$;
revoke execute on function share_my_document(uuid, boolean) from public, anon;
grant execute on function share_my_document(uuid, boolean) to authenticated;
