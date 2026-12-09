-- The changelog-email server function reads the queue and the list, and marks releases sent. Nothing more.
-- (New tables give the server role no rights by default since 0031.)
grant select on changelog_releases, changelog_recipients to service_role;
grant update (emailed_at) on changelog_releases to service_role;
