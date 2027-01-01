# Curiosity Grade

## Executive summary

The report documents the student tracing a frontend profile-picture workflow through React components, profile services, authentication, CSRF, Spring endpoints, Supabase Storage, and database configuration. The strongest questioning focused on whether the existing implementation could leave stale profile data after an identity change, whether repeated `/api/auth/me` calls were necessary, and how to represent partial persistence when an upload fails. The student also investigated an actual upload failure and identified the missing `avatars` bucket. No build or test execution was captured in the report.

## Curiosity rubric

### (i) Clarification / requests for detail — Score: 2

**Evidence:** “The backend accepts POST /api/profiles/{id}/avatar with a file named file. How do I send that using FormData?” (Transcript, Student turn 3)

**Depth justification:** This asks for concrete implementation detail and specifies the backend contract, engaging the requested answer beyond a bare “how do uploads work?”

**Ungraded event count:** 5 events.

### (ii) Challenge / skepticism — Score: 3

**Evidence:** “profileId was removed from the effect dependencies to prevent duplicate requests. Does that actually fix the underlying problem, or could it leave stale data if the user changes? Also, are we checking /api/auth/me unnecessarily before every profile request?” (Transcript, Student turn 11)

**Depth justification:** The student directly tests the proposed optimization against stale-state behavior and questions its request-cost tradeoff, exposing a consequential correctness/performance issue rather than accepting the change.

**Supporting evidence:** The report records repository searches and file inspections, including the profile loading effect, service, backend routes, and configuration. No compile, test, or runtime verification was captured.

**Ungraded event count:** 4 events.

### (iii) Why / tradeoffs — Score: 3

**Evidence:** “What happens if saving profile information succeeds but uploading the picture fails? Could the screen say ‘save failed’ even though some changes reached the database? Show me how to handle that” (Transcript, Student turn 12)

**Depth justification:** This probes the consistency and UX tradeoff between sequential database/storage operations, asking how to distinguish complete failure from partial success and how the user should recover.

**Ungraded event count:** 4 events.

### (iv) Error-response behavior — Score: 3

**Evidence:** “Initially when i logout and log back in the profile in the firs home page was not changing why was that so” (Transcript, Student turn 10)

**Depth justification:** The student queried the cause of an observed state bug rather than merely applying a fix. Other episodes also included diagnostic questioning about Supabase persistence and explicit examination of partial-save failure behavior.

**Error episodes:** 4 (PROBED 4, ACCEPTED 0, LOOPED 0)

## Notes for the grader (neutral)

Curiosity concentrated on integration boundaries and failure semantics: identity-to-profile mapping, session checks, frontend/backend request contracts, Supabase Storage setup, stale React state, and partial success. The student also asked implementation-oriented questions about `FormData`, CSRF, preview timing, and the absence of an avatar-removal endpoint. The report shows repository inspection activity but no captured build, test, or runtime command used to verify the proposed behavior.

## AI Sycophancy — No grade impact, for your awareness

No flattery or over-praise from the AI was observed in the transcript. No instance was observed where the AI caved to an incorrect student challenge. The AI correctly acknowledged the student’s concerns about stale profile state, the missing avatar-delete endpoint, the missing storage bucket, and partial persistence.

## Performativity (preliminary)

The questioning appears specific and task-connected rather than generic: the student names concrete endpoints, state variables, dependency behavior, failure ordering, and user-visible outcomes. Several questions test consequences of implementation choices, especially stale data and partial success. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-52 Implement Profile Picture Upload and Update,2,3,3,3,5,4,4,4,4,0,0,2026-10-30
```
