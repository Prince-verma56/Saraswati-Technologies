-- The 2018 homepage milestone described an SSL remote-access expansion. The
-- owner has corrected it: 2018 is the year Saraswati Technologies signed the
-- End User License Agreement with SAP.
--
-- Guarded on the exact text migration 0004 wrote, so wording an administrator
-- has since edited is never overwritten, and re-running changes nothing.

WITH home AS (SELECT id FROM cms_pages WHERE key = 'home')
UPDATE cms_sections s
SET draft_data = jsonb_set(
      s.draft_data, '{milestones,1,text}', '"Signed the End User License Agreement with SAP."'::jsonb
    ),
    published_data = CASE
      WHEN s.published_data IS NULL THEN NULL
      ELSE jsonb_set(s.published_data, '{milestones,1,text}', '"Signed the End User License Agreement with SAP."'::jsonb)
    END
FROM home
WHERE s.page_id = home.id
  AND s.key = 'about'
  AND (s.draft_data -> 'milestones' -> 1 ->> 'year') = '2018'
  AND (s.draft_data -> 'milestones' -> 1 ->> 'text') = 'Expanded SSL-encrypted remote access across Indian enterprise corridors.';
