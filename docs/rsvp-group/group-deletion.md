# Group leave and deletion

The backend stores membership on `event_rsvps.group_id`, `group_role`, and
`group_joined_at`. Leaving clears these fields while preserving attendance.
When the owner leaves, the earliest remaining member becomes owner. When nobody
remains, the group is deleted instead of being marked cancelled. RSVP cancellation
uses the same cleanup before deleting the RSVP row.

## API

- `GET /api/groups?mine=true`: the authenticated user's non-cancelled group summaries.
- `POST /api/groups/{id}/leave`: leave a group, including as owner; returns 204.
- `DELETE /api/groups/{id}`: current owner only; clears every member's group fields
  and deletes the group, preserving all RSVPs; returns 204.

Mutations require the session cookie and CSRF token. Identity and current ownership
come from the server. A missing group returns 404; insufficient membership or
ownership returns 403. Mutations serialize on the event row before locking RSVP
and group rows, in the same transaction as cleanup/deletion.

The Groups tab fetches saved memberships on entry and refresh. Leave/Delete updates
the list only after server success. Event cards and group details show Leave group
for members, and both Leave group and Delete group for owners.

- Owner leaves → ownership transfers to the earliest remaining member.
- Last person leaves → the group is deleted automatically.
- Leaving preserves the event RSVP and frees the user to join another group.
  Delete group likewise preserves every member's RSVP.

Member names are not retrieved by these summary endpoints.

## Existing cancelled groups

No schema migration is needed. This code change does not remove existing database
rows automatically. To clean historical cancelled groups, first inspect candidates:

```sql
SELECT g.id, g.event_id, g.name
FROM public.event_groups g
WHERE g.status = 'cancelled'
  AND NOT EXISTS (SELECT 1 FROM public.event_rsvps r WHERE r.group_id = g.id);
```

After reviewing candidates in the intended database, run a maintenance transaction
while participation writes are paused:

```sql
BEGIN;
LOCK TABLE public.event_groups, public.event_rsvps IN SHARE ROW EXCLUSIVE MODE;
DELETE FROM public.event_groups g
WHERE g.status = 'cancelled'
  AND NOT EXISTS (SELECT 1 FROM public.event_rsvps r WHERE r.group_id = g.id)
RETURNING g.id, g.name;
COMMIT;
```

Cancelled groups that still have RSVP references are deliberately excluded.

## Verification

Compile from `services/backend` with `mvn -DskipTests compile`, and build from
`app` with `npm run build`. No test files or test dependencies are added by this
change. Database checks should use a disposable database, not application data.

Relevant scenarios are empty-group deletion, ownership transfer, preserving RSVP
rows, non-owner rejection, rollback, RSVP cancellation, and both orderings of a
concurrent join and leave. The old `doesNotEnableGroupsTabOrLeaveEndpoint` test
expects these routes to be forbidden and no longer describes the implemented API.
