-- Retires the currency half of the commerce settings document.
--
-- `currencyRates` and `currencyRatesUpdatedAt` lived here while the currency
-- system was a settings blob. They are now in `currency_rates`, with effective
-- dating, provenance, history and an explicit publish step that a JSON document
-- cannot express.
--
-- Run only after the new tables became authoritative: migration 0013 copied the
-- values across (inverting the convention) and 0014 set their publication
-- state. Removing the keys here leaves one source of truth for exchange rates.
--
-- The tax keys in this document are untouched; they are still live.

UPDATE site_settings
SET data = data - 'currencyRates' - 'currencyRatesUpdatedAt',
    updated_at = now()
WHERE key = 'commerce'
  AND (data ? 'currencyRates' OR data ? 'currencyRatesUpdatedAt');
