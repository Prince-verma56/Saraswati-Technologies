-- The homepage About timeline jumped from 2015 to 2021 while the /about page
-- already carried a verified 2018 milestone (the remote-access network
-- expansion). This adds the matching entry to the homepage so both pages tell
-- the same story.
--
-- It only rewrites a section whose milestones are still exactly the three
-- seeded entries, so any wording an administrator has edited is left alone,
-- and running it twice changes nothing.

WITH home AS (SELECT id FROM cms_pages WHERE key = 'home'),
     filled AS (
       SELECT
         s.id,
         jsonb_build_array(
           jsonb_build_object('year', '2015', 'text', 'Began offering SAP hosting and remote server access.'),
           jsonb_build_object('year', '2018', 'text', 'Expanded SSL-encrypted remote access across Indian enterprise corridors.'),
           jsonb_build_object('year', '2021', 'text', 'Became an SAP PE Service Partner.'),
           jsonb_build_object('year', 'Today', 'text', 'Cloud and on-premises SAP hosting with 24×7 technical Basis support.')
         ) AS milestones
       FROM cms_sections s
       JOIN home ON home.id = s.page_id
       WHERE s.key = 'about'
         AND jsonb_array_length(COALESCE(s.draft_data -> 'milestones', '[]'::jsonb)) = 3
         AND (s.draft_data -> 'milestones' -> 0 ->> 'year') = '2015'
         AND (s.draft_data -> 'milestones' -> 1 ->> 'year') = '2021'
     )
UPDATE cms_sections s
SET draft_data = jsonb_set(s.draft_data, '{milestones}', filled.milestones),
    published_data = CASE
      WHEN s.published_data IS NULL THEN NULL
      ELSE jsonb_set(s.published_data, '{milestones}', filled.milestones)
    END
FROM filled
WHERE s.id = filled.id;
