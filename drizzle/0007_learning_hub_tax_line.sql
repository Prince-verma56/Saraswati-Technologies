-- The SAP Learning Hub Partner Edition product page publishes a tax line that
-- the earlier price import did not capture: "Price incl. GST (18%) ₹16,200.00".
-- It is stored verbatim, exactly as the page words it, and is never derived
-- from the headline amount.
--
-- No billing period is set. The page title says "Access For 1 Year" and its one
-- configuration option says "12 Months With 4 Certification Attempts", but the
-- entitlement is the owner's to confirm with SAP before it is published, so the
-- detail is recorded in the internal note instead.
--
-- Guarded: it only writes to a row that still carries no tax line, so an
-- administrator's own edit is never overwritten and re-running changes nothing.

UPDATE product_pricing
SET tax_display_text = 'Price incl. GST (18%) ₹16,200.00',
    pricing_notes = pricing_notes ||
      ' The product page is titled "SAP Learning Hub Access For 1 Year - Partner Edition" and its only configuration option reads "12 Months With 4 Certification Attempts (+₹106,200.00)". The option amount equals the headline amount, so the page does not make clear whether the total is Rs 106,200 or Rs 212,400. No duration and no territory are published: confirm the entitlement, the duration and the worldwide-access terms with SAP, then set the billing period and any variants in this editor.',
    updated_at = now()
WHERE product_slug = 'sap-learning-hub-partner-edition'
  AND tax_display_text = '';
