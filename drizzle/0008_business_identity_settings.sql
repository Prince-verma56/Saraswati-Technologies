-- Business registration & legal identity.
--
-- No schema change is needed: site_settings already stores one validated JSON
-- document per key, and the reader merges stored values over the code defaults,
-- so new fields never break an existing row. This migration only creates the
-- document, so a deployment does not have to run the seed to get it.
--
-- The identifiers supplied by the business owner are stored UNVERIFIED and with
-- both visibility switches off. Nothing reaches the public site until an
-- administrator records an internal check and turns a switch on — the gate is
-- in publicBusinessIdentity(), not in this row.

INSERT INTO site_settings (key, data)
VALUES (
  'business',
  jsonb_build_object(
    'gstin', '08BPSPK5020C1Z1',
    'udyamNumber', 'UDYAM-RJ-15-0023962',
    'gstinPublic', false,
    'udyamPublic', false,
    'verificationStatus', 'unverified',
    'verificationNote', '',
    'lastVerifiedAt', NULL,
    'sapPartnerProfileUrl', 'https://www.sap.com/partners/profile/saraswati-technologies'
  )
)
ON CONFLICT (key) DO NOTHING;
