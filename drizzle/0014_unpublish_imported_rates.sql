-- Migration 0013 imported three rates from an outside reference as
-- `status = 'published'` while also marking them `external_unverified`. Those
-- two together contradict the agreed policy: published means a visitor is
-- shown the figure, and an unverified figure must not be.
--
-- Their values and provenance are kept exactly as they are; only their public
-- eligibility is withdrawn. A Super Admin publishes them explicitly in
-- /admin/currencies, which is the act that makes a rate public.
--
-- Guarded on the unverified provenance, so a rate the business has since
-- entered and published itself is untouched.

UPDATE currency_rates
SET status = 'draft',
    published_by_id = NULL,
    notes = CASE WHEN notes = '' THEN 'Awaiting review.' ELSE notes END,
    updated_at = now()
WHERE provenance = 'external_unverified'
  AND status = 'published';
