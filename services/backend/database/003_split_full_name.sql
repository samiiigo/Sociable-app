ALTER TABLE public.profiles RENAME COLUMN full_name TO first_name;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name TEXT;
