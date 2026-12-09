-- 0030: write down hardening that was applied to the live database by hand and never recorded.
-- Found on 9 Dec 2026 by building Entruvant TEST from these files and comparing it with live.
-- On live this changes nothing; on any database built from the files it closes the same doors.
-- Row-level security already refused these requests; this removes the right to try.

-- Signed-out visitors have no business with these tables.
revoke all on task_comments, task_items, giving_areas, giving_comments, giving_reviews, giving_strategies,
  dd_requests, deletion_requests from anon;

-- Comments are permanent once written; requests are never deleted by the person who made them.
revoke update, delete on task_comments, giving_comments from authenticated;
revoke delete on dd_requests, deletion_requests from authenticated;

-- Internal helpers: called only from inside the database's own functions, never directly.
revoke execute on function event_visible(events), team_can(events), hours_can(uuid), is_ops(),
  lesson_course(uuid), name_of(uuid) from public, anon, authenticated;

-- Usage is logged only for people who are signed in.
revoke execute on function log_usage(text) from public, anon;
grant execute on function log_usage(text) to authenticated;
