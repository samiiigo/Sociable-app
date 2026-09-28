-- Enable Row Level Security on events table
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Security Policy: Allow public read access to all events (visitors and app users)
CREATE POLICY "Allow public read-only access" 
ON public.events 
FOR SELECT 
USING (true);

-- Basically how the database stays secure