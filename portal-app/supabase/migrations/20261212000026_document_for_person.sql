-- A document written for one person. A Discovery Report is private to the person it is written for
-- (entruvant.com: "your own Discovery Report"); until now every published document reached the whole family.
-- for_user_id set: only that member (and the advisor) ever sees it, and only they are notified.
-- for_user_id empty: as before, the whole family once published.

alter table documents add column for_user_id uuid references profiles on delete cascade;

-- The person must belong to the document's family.
create function document_person_ok() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.for_user_id is not null and not exists (
    select 1 from profiles where id = new.for_user_id and family_id = new.family_id and role = 'family') then
    raise exception 'That person is not in this family.';
  end if;
  return new;
end $$;
create trigger documents_person_ok before insert or update of for_user_id, family_id on documents
  for each row execute function document_person_ok();

drop policy documents_read on documents;
create policy documents_read on documents for select using (
  is_advisor_of(family_id)
  or (is_member_of(family_id) and (
    author_id = auth.uid()
    or (status <> 'draft' and audience = 'family' and (for_user_id is null or for_user_id = auth.uid()))))
);

create or replace function record_document_view(doc uuid) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = doc;
  if d.id is null or not (is_advisor_of(d.family_id) or (is_member_of(d.family_id) and (d.author_id = auth.uid()
      or (d.status <> 'draft' and d.audience = 'family' and (d.for_user_id is null or d.for_user_id = auth.uid()))))) then
    raise exception 'access denied';
  end if;
  perform log_event(d.family_id, 'viewed_document', d.title, d.id);
end $$;

create or replace function notify_document() returns trigger language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if new.status = 'published' and new.audience = 'family' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    for m in select id from profiles where family_id = new.family_id and role = 'family'
             and (new.for_user_id is null or id = new.for_user_id) loop
      perform notify(m.id, new.author_id, 'document', name_of(new.author_id) || ' published a document: ' || new.title,
        new.family_id, '/family/documents', '/advisor/families/' || new.family_id || '?tab=documents');
    end loop;
  end if;
  return new;
end $$;
