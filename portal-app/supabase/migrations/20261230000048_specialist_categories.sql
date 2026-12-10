-- D5: the full list of what Entruvant's trusted partners cover, for families of significant wealth and their
-- businesses. Grouped on screen (src/ui/specialists.ts AREA_GROUPS); the keys below must match AREA there.
-- Existing keys keep their meaning, so no firm changes area.

alter table specialists drop constraint if exists specialists_area_check;
alter table specialists add constraint specialists_area_check check (area in (
  -- Wealth and structure
  'legal', 'tax', 'investment', 'banking', 'accounting', 'insurance', 'family_office', 'succession', 'residency',
  -- Family and the next generation
  'governance', 'mediation', 'next_gen', 'education', 'counselling', 'later_life', 'special_needs',
  -- Giving and faith
  'philanthropy', 'faith_investing', 'pastoral',
  -- Health and wellbeing
  'medical', 'wellbeing', 'recovery',
  -- Security and privacy
  'technology', 'security', 'reputation',
  -- Homes and assets
  'property', 'household', 'art', 'aviation_marine', 'travel',
  'other'
));
