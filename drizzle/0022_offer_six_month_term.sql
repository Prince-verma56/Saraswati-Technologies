-- Offer a six-month term, quoted rather than listed.
--
-- The owner's instruction (WhatsApp, 9 Dec 2026) is that the self-serve menu is
-- 1 month, 3 months and 6 months at one user, and that anything beyond the
-- listed configurations goes to the sales team for a discounted price.
--
-- No six-month price has been published, so none is invented here: the option
-- is added to the duration axis with NO row in product_price_combinations. The
-- configurator therefore offers it and routes it to WhatsApp sales, which is
-- exactly what "above then contact with sales team" asks for.
--
-- Nothing existing is changed. The 1, 2 and 3-month listed prices stay exactly
-- as published, and withdrawing any of them is a separate, deliberate decision
-- for the owner to make in the admin panel.
INSERT INTO "product_durations" ("product_slug", "months", "label", "position", "active")
SELECT DISTINCT "product_slug", 6, '6 Months', 6, true
  FROM "product_price_combinations"
ON CONFLICT ("product_slug", "months") DO NOTHING;
