-- Duration options read from each product's own page on 2026-12-05.
--
-- The earlier import captured only the headline price, because just one
-- product page had been opened. Every product page in fact carries a "Months"
-- selector, and on all six pages sampled the 1-month option equals the
-- headline price exactly — so each option is the total for that term, not an
-- addition to a base.
--
-- Guarded on an empty variant list, so options an administrator has edited are
-- never overwritten and re-running changes nothing. Products are switched to
-- "from" mode because they now have several prices to start from.

UPDATE product_pricing SET
  variants = '[
    {"label":"1 Month · 1 User","amount":5900},
    {"label":"2 Months · 1 User","amount":9440},
    {"label":"3 Months · 1 User","amount":10620},
    {"label":"1 Month · 50 Users","amount":177000,"note":"Dedicated server"}
  ]'::jsonb,
  pricing_mode = 'from', updated_at = now()
WHERE product_slug = 'sap-s-4hana-2025-with-fiori-faa' AND jsonb_array_length(variants) = 0;
--> statement-breakpoint
UPDATE product_pricing SET
  variants = '[
    {"label":"1 Month · 1 User","amount":1770},
    {"label":"2 Months · 1 User","amount":2950},
    {"label":"3 Months · 1 User","amount":3540},
    {"label":"1 Month · 10 Users","amount":41300,"note":"Dedicated server"}
  ]'::jsonb,
  pricing_mode = 'from', updated_at = now()
WHERE product_slug = 'sap-ecc-6-0-ehp8-ides' AND jsonb_array_length(variants) = 0;
--> statement-breakpoint
-- SAP HANA XSA: the 2-month option is omitted on purpose. Its source page
-- shows "+12 000%" where an amount should be, which is an error on that page,
-- and a guessed figure would be worse than a missing option.
UPDATE product_pricing SET
  variants = '[
    {"label":"1 Month · 1 User","amount":8260},
    {"label":"3 Months · 1 User","amount":17700}
  ]'::jsonb,
  pricing_mode = 'from',
  pricing_notes = pricing_notes || ' The 2-month option is not imported: the source page shows "+12 000%" instead of an amount. Confirm the real figure and add it in this editor.',
  updated_at = now()
WHERE product_slug = 'sap-hana-xsa-2-7' AND jsonb_array_length(variants) = 0;
--> statement-breakpoint
UPDATE product_pricing SET
  variants = '[
    {"label":"1 Month · 1 User","amount":4720},
    {"label":"2 Months · 1 User","amount":7080},
    {"label":"3 Months · 1 User","amount":11800}
  ]'::jsonb,
  pricing_mode = 'from', updated_at = now()
WHERE product_slug = 'sap-bi-bw-7-5-on-hana' AND jsonb_array_length(variants) = 0;
