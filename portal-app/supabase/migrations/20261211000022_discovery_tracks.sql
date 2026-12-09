-- Discovery tracks: a family walks Family, Business, Giving, or any combination.
-- Chosen by the family's advisor (through the existing families update policy); everyone in the family can see them.
alter table families add column tracks text[] not null default '{family}'
  check (cardinality(tracks) between 1 and 3 and tracks <@ array['family', 'business', 'giving']::text[]);
