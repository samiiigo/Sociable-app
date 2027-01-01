-- Minimal PostGIS schema for repository integration tests.
-- Mirrors the events table and GiST index from database/001_initial_schema.sql.
-- The location column is populated directly by the test seed rows (no trigger),
-- which keeps this script free of PL/pgSQL bodies that init-script parsers mishandle.
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  venue TEXT,
  city TEXT,
  tags TEXT[],
  host TEXT,
  event_date DATE,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location GEOMETRY(Point, 4326),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  category TEXT,
  image_url TEXT,
  source_link TEXT,
  attendee_count INTEGER DEFAULT 0,
  attendees JSONB DEFAULT '[]'::jsonb,
  external_source_id TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_location ON events USING GIST (location);
