-- Embed active group membership on event_rsvps, then drop event_group_members.
-- History remains in _backup_event_group_members_pre_embed.
-- See docs/rsvp-group/membership-embed-runbook.md for pause/copy/resume order.
-- Keep in sync with services/backend/database/005_embed_group_membership_in_event_rsvps.sql

-- 1) Point-in-time backups (skipped if a prior run already created them)
DO $$
BEGIN
  IF to_regclass('public._backup_event_rsvps_pre_embed') IS NULL THEN
    CREATE TABLE public._backup_event_rsvps_pre_embed AS TABLE public.event_rsvps;
  END IF;
  IF to_regclass('public._backup_event_groups_pre_embed') IS NULL THEN
    CREATE TABLE public._backup_event_groups_pre_embed AS TABLE public.event_groups;
  END IF;
  IF to_regclass('public._backup_event_group_members_pre_embed') IS NULL THEN
    CREATE TABLE public._backup_event_group_members_pre_embed AS TABLE public.event_group_members;
  END IF;
END $$;

-- 2) Add nullable membership columns; existing RSVP rows stay intact
ALTER TABLE public.event_rsvps
  ADD COLUMN IF NOT EXISTS group_id UUID,
  ADD COLUMN IF NOT EXISTS group_role TEXT,
  ADD COLUMN IF NOT EXISTS group_joined_at TIMESTAMPTZ;

-- 3a) Referenced unique for composite FK (group must belong to the RSVP's event)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_event_groups_id_event'
      AND conrelid = 'public.event_groups'::regclass
  ) THEN
    ALTER TABLE public.event_groups
      ADD CONSTRAINT uq_event_groups_id_event UNIQUE (id, event_id);
  END IF;
END $$;

-- 3b) Membership fields are all-null (RSVP only) or a complete valid membership
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_event_rsvps_group_membership'
      AND conrelid = 'public.event_rsvps'::regclass
  ) THEN
    ALTER TABLE public.event_rsvps
      ADD CONSTRAINT chk_event_rsvps_group_membership
      CHECK (
        (group_id IS NULL AND group_role IS NULL AND group_joined_at IS NULL)
        OR (
          group_id IS NOT NULL
          AND group_role IN ('owner', 'member')
          AND group_joined_at IS NOT NULL
        )
      );
  END IF;
END $$;

-- 3c) Composite FK: (group_id, event_id) → event_groups(id, event_id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_event_rsvps_group_event'
      AND conrelid = 'public.event_rsvps'::regclass
  ) THEN
    ALTER TABLE public.event_rsvps
      ADD CONSTRAINT fk_event_rsvps_group_event
      FOREIGN KEY (group_id, event_id)
      REFERENCES public.event_groups (id, event_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_event_rsvps_group_id
  ON public.event_rsvps (group_id)
  WHERE group_id IS NOT NULL;

-- 4) Refuse to proceed when an active membership has no matching RSVP
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.event_group_members m
    WHERE m.left_at IS NULL
      AND NOT EXISTS (
        SELECT 1
        FROM public.event_rsvps r
        WHERE r.event_id = m.event_id
          AND r.user_id = m.user_id
      )
  ) THEN
    RAISE EXCEPTION
      'embed_group_membership: active event_group_members rows exist without matching event_rsvps; fix orphans before migrating';
  END IF;
END $$;

-- Copy active memberships onto matching RSVP rows (idempotent for already-filled rows)
UPDATE public.event_rsvps r
SET
  group_id = m.group_id,
  group_role = m.role,
  group_joined_at = m.joined_at
FROM public.event_group_members m
WHERE m.left_at IS NULL
  AND m.event_id = r.event_id
  AND m.user_id = r.user_id
  AND r.group_id IS NULL;

-- 5) Recalculate denormalized group counts from RSVP membership fields
UPDATE public.event_groups g
SET
  member_count = c.total,
  status = CASE
    WHEN g.status IN ('closed', 'cancelled') THEN g.status
    WHEN c.total = 0 THEN 'cancelled'
    WHEN c.total >= g.max_members THEN 'full'
    ELSE 'open'
  END,
  updated_at = NOW()
FROM (
  SELECT eg.id AS group_id, COUNT(r.id)::integer AS total
  FROM public.event_groups eg
  LEFT JOIN public.event_rsvps r ON r.group_id = eg.id
  GROUP BY eg.id
) c
WHERE g.id = c.group_id;

-- 6) Retire members table; SoT is event_rsvps.group_*
DROP TABLE IF EXISTS public.event_group_members;
