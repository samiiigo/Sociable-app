-- Use this SQL script to test the ingestion of events into the database for SCRUM-21.
INSERT INTO public.events (
    title,
    description,
    venue,
    city,
    category,
    start_time,
    end_time,
    latitude,
    longitude,
    external_source_id
)
VALUES (
    'SCRUM-21 Test Event',
    'Sample event for testing database ingestion.',
    'Sewell Park',
    'San Marcos',
    'community',
    '2026-10-15 18:00:00-05:00',
    '2026-10-15 20:00:00-05:00',
    29.8884,
    -97.9382,
    'scrum-21-test-001'
)
ON CONFLICT (external_source_id)
DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description
RETURNING
    id,
    title,
    external_source_id,
    latitude,
    longitude,
    location,
    updated_at;

    INSERT INTO public.events (
    title,
    description,
    venue,
    city,
    category,
    start_time,
    end_time,
    latitude,
    longitude,
    external_source_id
)

-- Use this SQL script to test the ingestion of events into the database for SCRUM-21; it should show an updated title
VALUES (
    'SCRUM-21 Updated Test Event',
    'Sample event for testing database ingestion.',
    'Sewell Park',
    'San Marcos',
    'community',
    '2026-10-15 18:00:00-05:00',
    '2026-10-15 20:00:00-05:00',
    29.8884,
    -97.9382,
    'scrum-21-test-001'
)
ON CONFLICT (external_source_id)
DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description
RETURNING
    id,
    title,
    external_source_id,
    latitude,
    longitude,
    location,
    updated_at;


-- Verfication queries to check if the event was ingested correctly
SELECT COUNT(*) AS event_count
FROM public.events
WHERE external_source_id = 'scrum-21-test-001';

SELECT id, title, external_source_id, location
FROM public.events
WHERE external_source_id = 'scrum-21-test-001';