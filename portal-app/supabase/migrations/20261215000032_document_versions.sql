-- 0032: documents keep every version, and gain a Giving type for the Giving folder.
-- A published document can be revised by its advisor. The version it replaces is kept, read-only,
-- for everyone who could read it, with its own file. Who a published document is for cannot change,
-- and it cannot go back to being a draft: the family has already been told it exists.

alter type doc_kind add value if not exists 'giving';
alter type audit_action add value if not exists 'updated_document';

alter table documents add column version int not null default 1;
alter table documents add column updated_at timestamptz;

create table document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents on delete cascade,
  family_id uuid not null references families on delete cascade,
  version int not null,
  title text not null,
  kind doc_kind not null,
  body text not null default '',
  file_path text,
  file_name text,
  file_type text,
  file_size int,
  published_at timestamptz,
  replaced_at timestamptz not null default now(),
  replaced_by uuid references profiles on delete set null,
  unique (document_id, version)
);
alter table document_versions enable row level security;
revoke all on document_versions from anon, authenticated;

-- Whether the person calling may read this document: the same rule as the documents_read policy (0029).
create function doc_readable(d documents) returns boolean language sql stable security definer set search_path = public as $$
  select is_advisor_of(d.family_id)
    or (is_member_of(d.family_id) and (d.author_id = auth.uid()
        or (d.status <> 'draft' and d.audience = 'family'
            and (d.for_user_id is null or d.for_user_id = auth.uid() or d.shared_with_family))))
$$;
revoke execute on function doc_readable(documents) from public, anon, authenticated;

create function document_keep_version() returns trigger language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if old.status <> 'published' then return new; end if;
  if new.status <> 'published' then raise exception 'A published document cannot go back to being a draft.'; end if;
  if new.for_user_id is distinct from old.for_user_id then
    raise exception 'Who a published document is for cannot change. Publish a new document instead.';
  end if;
  if (new.title, new.body, new.kind, new.file_path) is not distinct from (old.title, old.body, old.kind, old.file_path) then
    return new;
  end if;
  insert into document_versions (document_id, family_id, version, title, kind, body, file_path, file_name, file_type, file_size, published_at, replaced_by)
  values (old.id, old.family_id, old.version, old.title, old.kind, old.body, old.file_path, old.file_name, old.file_type, old.file_size,
          coalesce(old.updated_at, old.published_at), auth.uid());
  new.version := old.version + 1;
  new.updated_at := now();
  perform log_event(new.family_id, 'updated_document', new.title, new.id);
  -- Tell the people who can read it that it changed, never what changed.
  for m in select id from profiles where family_id = new.family_id and role = 'family' and status = 'active'
            and (new.for_user_id is null or id = new.for_user_id or new.shared_with_family) loop
    perform notify(m.id, auth.uid(), 'document', name_of(auth.uid()) || ' updated a document: ' || new.title,
      new.family_id, '/family/documents', '/advisor/families/' || new.family_id || '?tab=documents');
  end loop;
  return new;
end $$;
revoke execute on function document_keep_version() from public, anon, authenticated;
create trigger documents_keep_version before update on documents for each row execute function document_keep_version();

-- Earlier versions of a document, newest first, for anyone who may read the document itself.
create function document_history(doc uuid) returns setof document_versions language plpgsql stable security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = doc;
  if d.id is null or not doc_readable(d) then raise exception 'access denied'; end if;
  return query select * from document_versions where document_id = doc order by version desc;
end $$;
revoke execute on function document_history(uuid) from public, anon;
grant execute on function document_history(uuid) to authenticated;

-- A file from an earlier version downloads for exactly those who may read the document.
create function version_file_readable(path text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from document_versions v join documents d on d.id = v.document_id where v.file_path = path and doc_readable(d))
$$;
revoke execute on function version_file_readable(text) from public, anon;
grant execute on function version_file_readable(text) to authenticated;

drop policy if exists documents_download on storage.objects;
create policy documents_download on storage.objects for select to authenticated using (
  bucket_id = 'documents' and (
    exists (select 1 from public.documents d where d.file_path = storage.objects.name)
    or exists (select 1 from public.lesson_progress p where p.file_path = storage.objects.name)
    or public.version_file_readable(storage.objects.name)
  )
);

-- ——— Folders ———
-- Each family's documents are filed in folders, one level of subfolders deep. Only the advisor files.
-- A family member sees a folder only when it holds a document they may read: a folder's name alone
-- can say too much ("Margaret: separation"), so empty or private folders stay with the advisor.
create table document_folders (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  parent_id uuid references document_folders on delete restrict,
  name text not null check (length(trim(name)) between 1 and 60),
  ord int not null default 0,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create unique index document_folders_name on document_folders (family_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(trim(name)));
alter table document_folders enable row level security;
revoke all on document_folders from anon, authenticated;

alter table documents add column folder_id uuid references document_folders on delete restrict;

create function document_folder_ok() returns trigger language plpgsql security definer set search_path = public as $$
declare f document_folders;
begin
  if tg_table_name = 'document_folders' then
    if new.parent_id is not null then
      select * into f from document_folders where id = new.parent_id;
      if f.family_id is distinct from new.family_id then raise exception 'A folder belongs to one family.'; end if;
      if f.parent_id is not null then raise exception 'Folders go one level deep.'; end if;
      if new.id = new.parent_id then raise exception 'A folder cannot hold itself.'; end if;
    end if;
    if tg_op = 'UPDATE' and new.family_id <> old.family_id then raise exception 'A folder stays with its family.'; end if;
  elsif new.folder_id is not null then
    select * into f from document_folders where id = new.folder_id;
    if f.family_id is distinct from new.family_id then raise exception 'A document is filed in its own family''s folders.'; end if;
  end if;
  return new;
end $$;
revoke execute on function document_folder_ok() from public, anon, authenticated;
create trigger document_folders_ok before insert or update on document_folders for each row execute function document_folder_ok();
create trigger documents_folder_ok before insert or update of folder_id, family_id on documents for each row execute function document_folder_ok();

-- The family's folders as the caller may see them: all of them for the advisor, only the ones holding
-- something readable (or a subfolder that does) for a member.
create function family_folders(fid uuid) returns setof document_folders language plpgsql stable security definer set search_path = public as $$
begin
  if is_advisor_of(fid) then
    return query select * from document_folders where family_id = fid order by ord, lower(name);
  elsif is_member_of(fid) then
    return query
      with seen as (select distinct folder_id from documents d where d.family_id = fid and d.folder_id is not null and doc_readable(d))
      select f.* from document_folders f
      where f.family_id = fid and (f.id in (select folder_id from seen)
        or exists (select 1 from document_folders c where c.parent_id = f.id and c.id in (select folder_id from seen)))
      order by f.ord, lower(f.name);
  else
    raise exception 'access denied';
  end if;
end $$;
revoke execute on function family_folders(uuid) from public, anon;
grant execute on function family_folders(uuid) to authenticated;

create function save_folder(fid uuid, folder uuid, parent uuid, name_ text) returns document_folders language plpgsql security definer set search_path = public as $$
declare f document_folders;
begin
  if not is_advisor_of(fid) then raise exception 'Only the family''s advisor files documents.'; end if;
  if folder is null then
    insert into document_folders (family_id, parent_id, name, ord, created_by)
    values (fid, parent, trim(name_), coalesce((select max(ord) + 1 from document_folders where family_id = fid), 0), auth.uid())
    returning * into f;
  else
    update document_folders set name = trim(name_), parent_id = parent where id = folder and family_id = fid returning * into f;
    if f.id is null then raise exception 'No such folder.'; end if;
  end if;
  return f;
exception when unique_violation then raise exception 'There is already a folder with that name here.';
end $$;
revoke execute on function save_folder(uuid, uuid, uuid, text) from public, anon;
grant execute on function save_folder(uuid, uuid, uuid, text) to authenticated;

create function delete_folder(folder uuid) returns void language plpgsql security definer set search_path = public as $$
declare f document_folders;
begin
  select * into f from document_folders where id = folder;
  if f.id is null or not is_advisor_of(f.family_id) then raise exception 'Only the family''s advisor files documents.'; end if;
  if exists (select 1 from documents where folder_id = folder) or exists (select 1 from document_folders where parent_id = folder) then
    raise exception 'Move what is in this folder first.';
  end if;
  delete from document_folders where id = folder;
end $$;
revoke execute on function delete_folder(uuid) from public, anon;
grant execute on function delete_folder(uuid) to authenticated;

-- Filing changes nothing else about a document, so it is its own action (and allowed on any document,
-- family uploads included, which the advisor cannot otherwise edit).
create function file_document(doc uuid, folder uuid) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = doc;
  if d.id is null or not is_advisor_of(d.family_id) then raise exception 'Only the family''s advisor files documents.'; end if;
  update documents set folder_id = folder where id = doc;
end $$;
revoke execute on function file_document(uuid, uuid) from public, anon;
grant execute on function file_document(uuid, uuid) to authenticated;

-- Every family starts with the same four folders; existing documents are filed by type.
create function default_folders(fid uuid) returns void language sql security definer set search_path = public as $$
  insert into document_folders (family_id, name, ord) values
    (fid, 'Your journey', 0), (fid, 'Giving', 1), (fid, 'Agreements and legal', 2), (fid, 'Family records', 3)
  on conflict do nothing
$$;
revoke execute on function default_folders(uuid) from public, anon, authenticated;
create function families_default_folders() returns trigger language plpgsql security definer set search_path = public as $$
begin perform default_folders(new.id); return null; end $$;
revoke execute on function families_default_folders() from public, anon, authenticated;
create trigger families_default_folders after insert on families for each row execute function families_default_folders();

do $$ begin perform default_folders(id) from families; end $$;
update documents d set folder_id = (select f.id from document_folders f where f.family_id = d.family_id and f.parent_id is null
  and f.name = case when d.kind::text in ('snapshot', 'discovery', 'blueprint') then 'Your journey'
                    when d.kind::text = 'agreement' then 'Agreements and legal' end)
where d.folder_id is null and d.kind::text in ('snapshot', 'discovery', 'blueprint', 'agreement');
