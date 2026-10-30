-- Group RSVP tables: personal Going + named event groups + membership.
-- See docs/services/rsvp-architecture.md. Messaging tables are intentionally omitted.
-- Keep in sync with supabase/migrations/20261028050036_event_rsvps_and_groups.sql

-- 1. event_rsvps (Going)
CREATE TABLE IF NOT EXISTS public.event_rsvps (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_rsvps_user
  ON public.event_rsvps (user_id, created_at DESC);

-- 2. event_groups
CREATE TABLE IF NOT EXISTS public.event_groups (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  created_by    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  max_members   INTEGER NOT NULL CHECK (max_members BETWEEN 2 AND 100),
  member_count  INTEGER NOT NULL DEFAULT 1 CHECK (member_count >= 0),
  status        TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open', 'full', 'closed', 'cancelled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_groups_event_id
  ON public.event_groups (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_groups_created_by
  ON public.event_groups (created_by);

CREATE INDEX IF NOT EXISTS idx_event_groups_open
  ON public.event_groups (event_id)
  WHERE status = 'open';

-- One active created group per user per event
CREATE UNIQUE INDEX IF NOT EXISTS uq_event_groups_creator_active
  ON public.event_groups (event_id, created_by)
  WHERE status IN ('open', 'full');

CREATE OR REPLACE FUNCTION public.set_event_groups_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_event_groups_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_event_groups_updated_at() FROM anon, authenticated;

DROP TRIGGER IF EXISTS trg_event_groups_updated_at ON public.event_groups;
CREATE TRIGGER trg_event_groups_updated_at
BEFORE UPDATE ON public.event_groups
FOR EACH ROW
EXECUTE FUNCTION public.set_event_groups_updated_at();

-- 3. event_group_members
CREATE TABLE IF NOT EXISTS public.event_group_members (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id   UUID NOT NULL REFERENCES public.event_groups(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id   UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'member'
               CHECK (role IN ('owner', 'member')),
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at    TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_event_group_members_active
  ON public.event_group_members (group_id, user_id)
  WHERE left_at IS NULL;

-- One active group membership per user per event
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_group_per_user_per_event
  ON public.event_group_members (user_id, event_id)
  WHERE left_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_event_group_members_user
  ON public.event_group_members (user_id, joined_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_group_members_group
  ON public.event_group_members (group_id, joined_at);

-- RLS: Spring JDBC authorizes; Data API stays locked without policies.
ALTER TABLE public.event_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_group_members ENABLE ROW LEVEL SECURITY;
