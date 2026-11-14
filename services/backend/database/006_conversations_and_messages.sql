-- Messaging schema: conversations + messages for RSVP group chat.
-- Lives in the shared Supabase Postgres alongside event_groups / profiles.
-- Core reads conversations for membership checks; messaging owns conversation/message writes.
-- Apply through Supabase migrations once, not separately from each application's startup.

-- 1. conversations — one per event group (1:1)
CREATE TABLE IF NOT EXISTS public.conversations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type            TEXT NOT NULL DEFAULT 'group'
                    CHECK (type IN ('group')),
  event_group_id  UUID NOT NULL UNIQUE
                    REFERENCES public.event_groups(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. messages — chat history for a conversation
CREATE TABLE IF NOT EXISTS public.messages (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  body             TEXT NOT NULL,
  message_type     TEXT NOT NULL DEFAULT 'text'
                     CHECK (message_type IN ('text', 'system')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  edited_at        TIMESTAMPTZ,
  deleted_at       TIMESTAMPTZ
);

-- Primary read path: a conversation's history newest-first, with a stable id
-- tiebreaker for keyset pagination (conversation_id, created_at DESC, id DESC).
CREATE INDEX IF NOT EXISTS idx_messages_conversation
  ON public.messages (conversation_id, created_at DESC, id DESC);

-- Profile deletion sets sender_id to NULL; index the referencing column for that operation.
CREATE INDEX IF NOT EXISTS idx_messages_sender
  ON public.messages (sender_id) WHERE sender_id IS NOT NULL;

-- Browser clients must use messaging APIs, not direct Supabase table access.
-- Revoke table privileges as well as enabling RLS (RLS does not cover every table operation).
REVOKE ALL PRIVILEGES ON TABLE public.conversations, public.messages
  FROM PUBLIC, anon, authenticated;

-- The current core datasource defaults to postgres, which can read these tables as owner.
-- A future dedicated JDBC role needs explicit table grants AND a suitable RLS policy.
-- These migrations deliberately do not create login roles or contain database passwords.
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
