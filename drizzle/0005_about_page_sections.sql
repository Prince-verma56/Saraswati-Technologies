-- /about gains four layout sections (expertise, approach, trust, closing CTA)
-- and is renumbered so the page reads in its intended order. The seed only
-- inserts sections that are missing and would place the new ones after the
-- existing positions, so the rows are created here with the right order
-- instead. Every one of them is a layout section whose copy lives in code,
-- exactly like the story, timeline and facility sections already there, so
-- their data is an empty object.

INSERT INTO cms_sections (page_id, key, draft_data, draft_visible, draft_position, published_data, published_visible, published_position)
SELECT p.id, v.key, '{}'::jsonb, true, v.position, '{}'::jsonb, true, v.position
FROM cms_pages p
CROSS JOIN (VALUES ('expertise', 2), ('approach', 4), ('trust', 5), ('cta', 7)) AS v(key, position)
WHERE p.key = 'about'
  AND NOT EXISTS (SELECT 1 FROM cms_sections s WHERE s.page_id = p.id AND s.key = v.key);

-- Renumber every About section to the intended reading order.
UPDATE cms_sections s
SET draft_position = v.position, published_position = v.position
FROM cms_pages p,
     (VALUES ('hero', 0), ('story', 1), ('expertise', 2), ('timeline', 3), ('approach', 4), ('trust', 5), ('facility', 6), ('cta', 7)) AS v(key, position)
WHERE p.key = 'about'
  AND s.page_id = p.id
  AND s.key = v.key
  AND (s.draft_position <> v.position OR s.published_position <> v.position);
