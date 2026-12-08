-- What the live portal needs beyond the initial schema: file storage, sign-in logging,
-- and files on Academy assignments. Invitations are handled by the server functions in
-- supabase/functions (they need the service role to create sign-in accounts).

-- ---------------------------------------------------------------- Academy assignment files

alter table lesson_progress
  add column file_name text,
  add column file_type text,
  add column file_size int check (file_size <= 25 * 1024 * 1024);

-- ---------------------------------------------------------------- sign-in logging

-- Called by the app after each sign-in. Families see when their advisor signed in? No:
-- the family access log shows only advisor actions on their family, and an advisor's
-- sign-in has no family, so this is for Entruvant's own record.
create function record_sign_in() returns void language sql security definer set search_path = public as
$$ select log_event(my_family_id(), 'signed_in') where my_role() is not null $$;
grant execute on function record_sign_in() to authenticated;

-- ---------------------------------------------------------------- file storage

-- One private bucket. Objects live under '<family id>/...'. Nothing is public;
-- the app downloads through short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 25 * 1024 * 1024)
on conflict (id) do nothing;

create function storage_family(object_name text) returns uuid language sql immutable as $$
  select case when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(object_name, '/', 1)::uuid end
$$;

-- Upload: into your own family's folder (members) or a family you advise (advisors).
create policy documents_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'documents' and (is_member_of(storage_family(name)) or is_advisor_of(storage_family(name)))
);

-- Download: only a file attached to a document or an assignment you are allowed to see.
-- The subqueries run under the same row-level security as the app, so a file is
-- exactly as private as the record it belongs to.
create policy documents_download on storage.objects for select to authenticated using (
  bucket_id = 'documents' and (
    exists (select 1 from public.documents d where d.file_path = storage.objects.name)
    or exists (select 1 from public.lesson_progress p where p.file_path = storage.objects.name)
  )
);
-- No update or delete policies: uploaded files cannot be changed or removed by clients.
