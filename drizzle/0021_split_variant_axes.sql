-- Split the fused variant labels into the duration × users matrix.
--
-- "1 Month · 1 User" and "1 Month · 50 Users" become a duration, a user tier
-- and one priced cell, carrying the SAME amount. No price is recalculated,
-- scaled or invented: the business's figures are not linear in either axis, so
-- a cell that was never published stays absent and the product simply does not
-- offer that combination.
--
-- A product is converted only when EVERY one of its labels parses. Anything
-- unexpected leaves that product on 'legacy', where it behaves exactly as it
-- does today. Re-running changes nothing.
DO $$
DECLARE
  rec            record;
  variant        jsonb;
  parsed         text[];
  months_value   integer;
  users_value    integer;
  all_parsed     boolean;
  duration_row   uuid;
  tier_row       uuid;
BEGIN
  FOR rec IN
    SELECT product_slug, variants
    FROM product_pricing
    WHERE configuration_mode = 'legacy'
      AND jsonb_array_length(variants) > 0
  LOOP
    -- First pass: can every label be read with confidence?
    all_parsed := true;
    FOR variant IN SELECT * FROM jsonb_array_elements(rec.variants) LOOP
      parsed := regexp_match(variant ->> 'label', '^\s*(\d+)\s+Months?\s*·\s*(\d+)\s+Users?\s*$');
      IF parsed IS NULL THEN
        all_parsed := false;
      END IF;
    END LOOP;

    CONTINUE WHEN NOT all_parsed;

    -- Second pass: write the axes and the priced cells.
    FOR variant IN SELECT * FROM jsonb_array_elements(rec.variants) LOOP
      parsed := regexp_match(variant ->> 'label', '^\s*(\d+)\s+Months?\s*·\s*(\d+)\s+Users?\s*$');
      months_value := parsed[1]::integer;
      users_value  := parsed[2]::integer;

      INSERT INTO product_durations (product_slug, months, label, position)
      VALUES (
        rec.product_slug,
        months_value,
        months_value || CASE WHEN months_value = 1 THEN ' Month' ELSE ' Months' END,
        months_value
      )
      ON CONFLICT (product_slug, months) DO NOTHING;

      INSERT INTO product_user_tiers (product_slug, users, label, position)
      VALUES (
        rec.product_slug,
        users_value,
        users_value || CASE WHEN users_value = 1 THEN ' User' ELSE ' Users' END,
        users_value
      )
      ON CONFLICT (product_slug, users) DO NOTHING;

      SELECT id INTO duration_row FROM product_durations
        WHERE product_slug = rec.product_slug AND months = months_value;
      SELECT id INTO tier_row FROM product_user_tiers
        WHERE product_slug = rec.product_slug AND users = users_value;

      INSERT INTO product_price_combinations
        (product_slug, duration_id, user_tier_id, amount, note)
      VALUES (
        rec.product_slug,
        duration_row,
        tier_row,
        (variant ->> 'amount')::integer,
        COALESCE(variant ->> 'note', '')
      )
      ON CONFLICT (duration_id, user_tier_id) DO NOTHING;
    END LOOP;

    UPDATE product_pricing
       SET configuration_mode = 'matrix', updated_at = now()
     WHERE product_slug = rec.product_slug;
  END LOOP;
END $$;--> statement-breakpoint

-- SAP Learning Hub prices by formula (unit × users × months × term discount),
-- which the subscription block already describes.
UPDATE "product_pricing"
   SET "configuration_mode" = 'formula'
 WHERE COALESCE(("subscription" ->> 'enabled')::boolean, false) = true
   AND "configuration_mode" = 'legacy';
