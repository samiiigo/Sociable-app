#!/usr/bin/env bash
# Run from any directory. Requires Docker; creates only a disposable PostgreSQL container.
set -euo pipefail
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
SUPABASE_DIR="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
MIGRATION="$SUPABASE_DIR/migrations/20261025000100_use_separate_profile_names.sql"
INITIAL="$SUPABASE_DIR/migrations/20260924044318_initial_schema_and_rls.sql"
container_id=''
error_log="$(mktemp)"
cleanup() {
  if [ -n "$container_id" ]; then docker rm -f "$container_id" >/dev/null; fi
  rm -f "$error_log"
}
trap cleanup EXIT
# No host ports, mounted project files, cloud credentials, or persistent volumes.
container_id=$(docker run -d --rm --network none \
  --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_PASSWORD=isolated-test-only postgres:17-alpine)
ready=false
for attempt in {1..30}; do
  if docker exec "$container_id" pg_isready -U postgres >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
if [ "$ready" != true ]; then
  docker logs "$container_id"
  exit 1
fi
sql() { docker exec -i "$container_id" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$1"; }
bootstrap() {
  docker exec "$container_id" createdb -U postgres "$1"
  sql "$1" <<'SQL'
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
SQL
  # Use the repository's actual original profile table, function and trigger.
  # PostGIS and unrelated event objects are not required by this migration.
  awk '/^-- 2\. EVENTS TABLE/ {exit} !/^CREATE EXTENSION/ {print}' "$INITIAL" | sql "$1"
  sql "$1" <<'SQL'
INSERT INTO auth.users VALUES (
 '11111111-1111-1111-1111-111111111111',
 '{"full_name":"Legacy Name"}'::jsonb
);
SQL
}
assert_migrated() {
  sql "$1" <<'SQL'
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='profiles' AND column_name='full_name') THEN
    RAISE EXCEPTION 'full_name still exists';
  END IF;
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema='public' AND table_name='profiles'
        AND column_name IN ('first_name','last_name') AND data_type='text' AND is_nullable='YES') <> 2 THEN
    RAISE EXCEPTION 'Separate nullable text names missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles
      WHERE id='11111111-1111-1111-1111-111111111111' AND first_name='Legacy Name') THEN
    RAISE EXCEPTION 'Existing data was not preserved';
  END IF;
END $$;
INSERT INTO auth.users VALUES (
 '22222222-2222-2222-2222-222222222222',
 '{"first_name":"Ada","last_name":"Lovelace"}'::jsonb
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles
      WHERE id='22222222-2222-2222-2222-222222222222'
        AND first_name='Ada' AND last_name='Lovelace'
        AND username='user_22222222') THEN
    RAISE EXCEPTION 'Signup trigger did not copy separate names';
  END IF;
END $$;
DELETE FROM auth.users WHERE id='22222222-2222-2222-2222-222222222222';
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles
      WHERE id='22222222-2222-2222-2222-222222222222') THEN
    RAISE EXCEPTION 'Profile deletion did not cascade';
  END IF;
END $$;
SQL
}
bootstrap original
sql original < "$MIGRATION"
assert_migrated original
printf '%s\n' 'PASS: original schema, legacy data preservation, signup trigger, cascade'
sql original < "$MIGRATION"
assert_migrated original
printf '%s\n' 'PASS: migration repeat run'
bootstrap already_updated
sql already_updated <<'SQL'
ALTER TABLE public.profiles RENAME COLUMN full_name TO first_name;
ALTER TABLE public.profiles ADD COLUMN last_name text;
UPDATE public.profiles SET last_name='Preserve me';
SQL
sql already_updated < "$MIGRATION"
assert_migrated already_updated
sql already_updated <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles
      WHERE id='11111111-1111-1111-1111-111111111111' AND last_name='Preserve me') THEN
    RAISE EXCEPTION 'Existing last name was changed';
  END IF;
END $$;
SQL
printf '%s\n' 'PASS: already-updated schema and separate-name data preserved'
bootstrap conflicting
sql conflicting <<'SQL'
ALTER TABLE public.profiles ADD COLUMN first_name text;
SQL
if sql conflicting < "$MIGRATION" >"$error_log" 2>&1; then
  printf '%s\n' 'FAIL: conflicting columns should have been rejected'
  exit 1
fi
if ! grep -q 'Both full_name and first_name exist' "$error_log"; then
  cat "$error_log"
  exit 1
fi
sql conflicting <<'SQL'
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='profiles' AND column_name='last_name') THEN
    RAISE EXCEPTION 'Failed migration left partial changes';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles
      WHERE id='11111111-1111-1111-1111-111111111111' AND full_name='Legacy Name') THEN
    RAISE EXCEPTION 'Failed migration changed data';
  END IF;
END $$;
-- The original trigger must still work after the failed transaction.
INSERT INTO auth.users VALUES (
 '33333333-3333-3333-3333-333333333333', '{"full_name":"Still works"}'::jsonb
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles
      WHERE id='33333333-3333-3333-3333-333333333333' AND full_name='Still works') THEN
    RAISE EXCEPTION 'Original trigger was changed by failed migration';
  END IF;
END $$;
SQL
printf '%s\n' 'PASS: conflicting columns rejected with transaction rollback' 'All isolated profile-name migration checks passed.'
