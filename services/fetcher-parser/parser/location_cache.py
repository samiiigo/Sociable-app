"""Shared cache: resolved results are reusable; unresolved results require review.
Temporary failures stay pending until their retry time.
"""
from uuid import UUID

from psycopg_pool import AsyncConnectionPool

# Reserved key cannot collide with normalized venue queries (which have no underscores).
_CLOCK_KEY = "__geocoding_provider_clock__"


class MemoryLocationCache:
    """Process-local fallback for development without a shared cache database."""
    def __init__(self, *, min_interval=1.0):
        self.min_interval = min_interval
        self.rows = {}
        self.next_request = 0.0

    async def close(self):
        pass

    async def lookup_or_claim(self, key, token, *, allow_lookup):
        import time
        now = time.monotonic()
        row = self.rows.get(key)
        if row and row[1] > now:
            return 'hit', row[0]
        if not allow_lookup:
            return 'busy', None
        if now < self.next_request:
            return 'throttled', None
        self.next_request = now + self.min_interval
        return 'claimed', None

    async def save(self, key, token, result, *, retry_seconds=None):
        import time
        self.rows[key] = (result, time.monotonic() + (retry_seconds or 86400) if result is None else float('inf'))
        return True

    async def cooldown(self, seconds):
        import time
        self.next_request = max(self.next_request, time.monotonic() + seconds)


class PostgresLocationCache:
    def __init__(self, database_url: str, *, min_interval: float = 1.0):
        self.database_url = database_url
        self.min_interval = min_interval
        self._pool = None

    async def _connections(self):
        if self._pool is None:
            self._pool = AsyncConnectionPool(
                self.database_url, min_size=0, max_size=2, timeout=1.5,
                reconnect_timeout=2, open=False,
                kwargs={"connect_timeout": 2, "prepare_threshold": None},
            )
            await self._pool.open()
        return self._pool

    async def close(self):
        if self._pool is not None:
            await self._pool.close()
            self._pool = None

    async def lookup_or_claim(self, key: str, token: UUID, *, allow_lookup: bool):
        """Return hit, claimed, or busy; commit claims before making API requests."""
        pool = await self._connections()
        async with pool.connection() as conn:
            async with conn.transaction():
                await conn.execute("SET LOCAL statement_timeout = '500ms'")
                await conn.execute("SET LOCAL lock_timeout = '200ms'")
                cursor = await conn.execute("""
                    SELECT status, latitude, longitude,
                           retry_after IS NOT NULL AND retry_after > now()
                    FROM parser_cache.geocoding_cache WHERE query_key=%s
                    """, (key,))
                row = await cursor.fetchone()
                if row and row[0] == "resolved":
                    return "hit", [row[1], row[2]]
                if row and (row[0] == "unresolved" or (row[0] == "pending" and row[3])):
                    return "hit", None
                if not allow_lookup:
                    return "busy", None
                cursor = await conn.execute("""
                    INSERT INTO parser_cache.geocoding_cache
                        (query_key,status,lease_token,lease_until)
                    VALUES (%s,'pending',%s,now()+interval '30 seconds')
                    ON CONFLICT(query_key) DO UPDATE SET
                        status='pending',lease_token=excluded.lease_token,
                        lease_until=excluded.lease_until,updated_at=now()
                    WHERE geocoding_cache.status='pending'
                      AND (geocoding_cache.lease_until IS NULL OR geocoding_cache.lease_until<=now())
                      AND (geocoding_cache.retry_after IS NULL OR geocoding_cache.retry_after<=now())
                    RETURNING lease_token
                    """, (key,token))
                if not await cursor.fetchone():
                    return "busy", None
                cursor = await conn.execute("""
                    INSERT INTO parser_cache.geocoding_cache(query_key,status,retry_after)
                    VALUES (%s,'pending',now()+(%s * interval '1 second'))
                    ON CONFLICT(query_key) DO UPDATE SET retry_after=excluded.retry_after,updated_at=now()
                    WHERE geocoding_cache.retry_after IS NULL OR geocoding_cache.retry_after<=now()
                    RETURNING query_key
                    """, (_CLOCK_KEY,self.min_interval))
                if not await cursor.fetchone():
                    await conn.execute("""
                        UPDATE parser_cache.geocoding_cache SET lease_token=NULL,lease_until=NULL
                        WHERE query_key=%s AND lease_token=%s
                        """, (key,token))
                    return "throttled", None
                return "claimed", None

    async def save(self, key: str, token: UUID, result, *, retry_seconds: float | None = None):
        """No retry_seconds means a confirmed unresolved result needs manual review."""
        pool = await self._connections()
        lat, lon = result if result is not None else (None,None)
        async with pool.connection() as conn:
            await conn.execute("SET LOCAL statement_timeout = '500ms'")
            await conn.execute("SET LOCAL lock_timeout = '200ms'")
            cursor = await conn.execute("""
                UPDATE parser_cache.geocoding_cache
                SET latitude=%s,longitude=%s,status=%s,
                    retry_after=CASE WHEN %s THEN NULL ELSE now()+(%s * interval '1 second') END,
                    lease_token=NULL,lease_until=NULL,updated_at=now()
                WHERE query_key=%s AND lease_token=%s AND lease_until>now()
                RETURNING query_key
                """, (lat,lon,'resolved' if result is not None else ('pending' if retry_seconds is not None else 'unresolved'),
                       result is not None or retry_seconds is None,retry_seconds,key,token))
            return bool(await cursor.fetchone())

    async def cooldown(self, seconds: float):
        pool = await self._connections()
        async with pool.connection() as conn:
            await conn.execute("SET LOCAL statement_timeout = '500ms'")
            await conn.execute("SET LOCAL lock_timeout = '200ms'")
            await conn.execute("""
                UPDATE parser_cache.geocoding_cache
                SET retry_after=greatest(retry_after,now()+(%s * interval '1 second')),
                    updated_at=now() WHERE query_key=%s
                """, (seconds,_CLOCK_KEY))
