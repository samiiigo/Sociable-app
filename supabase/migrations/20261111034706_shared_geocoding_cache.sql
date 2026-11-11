-- Shared parser cache only
CREATE SCHEMA IF NOT EXISTS parser_cache;
CREATE TABLE IF NOT EXISTS parser_cache.geocoding_cache (
    query_key TEXT PRIMARY KEY,
    latitude DOUBLE PRECISION CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION CHECK (longitude BETWEEN -180 AND 180),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','resolved','unresolved')),
    lease_token UUID,
    lease_until TIMESTAMPTZ,
    retry_after TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status <> 'resolved' OR (latitude IS NOT NULL AND longitude IS NOT NULL))
);
ALTER TABLE parser_cache.geocoding_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON SCHEMA parser_cache FROM PUBLIC, anon, authenticated;
REVOKE ALL ON parser_cache.geocoding_cache FROM PUBLIC, anon, authenticated;
DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='parser_geocoding') THEN
        CREATE ROLE parser_geocoding LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
    END IF;
END $$;
-- Set the login password separately via deployment secrets, never in this file.
GRANT USAGE ON SCHEMA parser_cache TO parser_geocoding;
GRANT SELECT, INSERT, UPDATE ON parser_cache.geocoding_cache TO parser_geocoding;
CREATE POLICY parser_geocoding_access ON parser_cache.geocoding_cache
    FOR ALL TO parser_geocoding USING (true) WITH CHECK (true);
