-- /services gains the SAP Learning Hub & certification access block, placed
-- directly after the service chapters and before the scope callout.
--
-- The row is inserted with an empty data object on purpose: section data is
-- resolved as { ...definition.defaults, ...stored }, so an empty object
-- resolves to the verified defaults in the page definition and the copy stays
-- in one place instead of being duplicated into SQL.
--
-- Guarded by NOT EXISTS, and the renumber only touches rows already out of
-- position, so running this twice changes nothing.

INSERT INTO cms_sections (page_id, key, draft_data, draft_visible, draft_position, published_data, published_visible, published_position)
SELECT p.id, 'learningHub', '{}'::jsonb, true, 2, '{}'::jsonb, true, 2
FROM cms_pages p
WHERE p.key = 'services'
  AND NOT EXISTS (SELECT 1 FROM cms_sections s WHERE s.page_id = p.id AND s.key = 'learningHub');

UPDATE cms_sections s
SET draft_position = v.position, published_position = v.position
FROM cms_pages p,
     (VALUES ('hero', 0), ('chapters', 1), ('learningHub', 2), ('scope', 3), ('feedback', 4), ('cta', 5)) AS v(key, position)
WHERE p.key = 'services'
  AND s.page_id = p.id
  AND s.key = v.key
  AND (s.draft_position <> v.position OR s.published_position <> v.position);
