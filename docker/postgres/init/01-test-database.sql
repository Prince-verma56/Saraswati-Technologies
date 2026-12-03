-- Runs once, when the volume is first initialised. Creates the separate database
-- used by the automated test suite so tests never touch development data.
SELECT 'CREATE DATABASE saraswati_test OWNER ' || quote_ident(current_user)
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'saraswati_test')\gexec
