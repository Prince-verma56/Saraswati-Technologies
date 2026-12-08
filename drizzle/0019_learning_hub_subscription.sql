-- SAP Learning Hub: the Saraswati monthly commercial package.
--
-- The per-user monthly figure is the business's own published annual amount
-- (₹106,200 for one user for one year) divided by twelve. It is an arithmetic
-- restatement of a verified figure rather than a new price, and it is editable
-- in Admin › Products › Pricing. The owner must still confirm both the figure
-- and whether terms shorter than SAP's published 12–36 month contract may be
-- resold; switching `enabled` to false withdraws the configurator entirely and
-- restores the ordinary purchase panel.
--
-- Only the Learning Hub row is touched, and only where an administrator has
-- not already configured a subscription, so re-running this changes nothing.
UPDATE "product_pricing"
SET "subscription" = jsonb_build_object(
      'enabled', true,
      'unitAmount', 8850,
      'unitLabel', 'authorized user',
      'minUsers', 1,
      'maxUsers', 100,
      'defaultUsers', 1,
      'terms', jsonb_build_array(
        jsonb_build_object('months', 1, 'discountPercent', 0, 'published', true),
        jsonb_build_object('months', 3, 'discountPercent', 5, 'published', true),
        jsonb_build_object('months', 6, 'discountPercent', 10, 'published', true)
      ),
      'note', 'A Saraswati Technologies commercial package. SAP''s own published subscription is sold per user per year on a 12-36 month contract; the monthly terms here are ours and are confirmed with you before anything is invoiced.'
    ),
    "updated_at" = now()
WHERE "product_slug" = 'sap-learning-hub-partner-edition'
  AND COALESCE(("subscription" ->> 'enabled')::boolean, false) = false;
