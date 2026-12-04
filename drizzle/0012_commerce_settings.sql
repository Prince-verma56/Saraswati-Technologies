-- Pricing & tax settings: the default tax rate the business charges and the
-- currencies prices may be displayed in.
--
-- Stored as its own settings document rather than inside Company Information,
-- because it carries a different permission (`pricing.edit`) and changes what
-- every price on the site renders.
--
-- No conversion rate is seeded. An exchange rate we have not verified would put
-- a made-up figure next to a real price, so the currency switcher stays hidden
-- and the site is rupee-only until an administrator records one.

INSERT INTO site_settings (key, data)
VALUES (
  'commerce',
  jsonb_build_object(
    'defaultTaxRatePercent', 18,
    'defaultTaxInclusive', true,
    'taxLabel', 'GST',
    'currencyRates', '[]'::jsonb,
    'currencyRatesUpdatedAt', ''
  )
)
ON CONFLICT (key) DO NOTHING;
