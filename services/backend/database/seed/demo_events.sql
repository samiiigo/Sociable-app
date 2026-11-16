-- Demo data for manually testing the map viewport & clustering endpoints (SCRUM-23).
-- Real scraped TXST / San Marcos events. NOT a migration — files under database/seed/
-- are never auto-run; load them by hand only.
--
-- Load into local Supabase:
--   docker exec -i -e PGPASSWORD=postgres supabase_db_sociable \
--     psql -U postgres -d postgres < services/backend/database/seed/demo_events.sql
--
-- The events table trigger fills `location` from latitude/longitude.
-- Remove afterward with:
--   DELETE FROM public.events WHERE external_source_id LIKE 'scrum23-demo-%';

INSERT INTO public.events (title, city, latitude, longitude, start_time, external_source_id) VALUES
 ('Long Night Against Procrastination','San Marcos',29.8891111111111,-97.9431111111111,'2026-11-11 23:00:00+00','scrum23-demo-1'),
 ('AMA November Meeting','San Marcos',NULL,NULL,'2026-11-12 00:00:00+00','scrum23-demo-2'),
 ('Phi Kappa Phi Student Meeting','San Marcos',29.8891446,-97.9393882,'2026-11-11 23:00:00+00','scrum23-demo-3'),
 ('Write Time','San Marcos',29.8891111111111,-97.9431111111111,'2026-11-11 22:00:00+00','scrum23-demo-4'),
 ('Student Urban Planning Organization Wednesday Meeting','San Marcos',NULL,NULL,'2026-11-12 00:30:00+00','scrum23-demo-5'),
 ('Conchas y Cafe','San Marcos',29.88935,-97.94438,'2026-11-12 16:00:00+00','scrum23-demo-6'),
 ('First Gen in Focus',NULL,NULL,NULL,'2026-11-12 16:00:00+00','scrum23-demo-7'),
 ('Coffee Chats with TXST CS Alumni','San Marcos',29.8874519,-97.9454309,'2026-11-12 00:30:00+00','scrum23-demo-8'),
 ('Growing a Culture of Consent',NULL,NULL,NULL,'2026-11-10 17:00:00+00','scrum23-demo-9')
ON CONFLICT (external_source_id) DO NOTHING;
