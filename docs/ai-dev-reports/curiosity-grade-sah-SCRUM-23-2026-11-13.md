# Curiosity Grade

## Executive summary

The report documents a sustained exploration of a Spring Boot/PostGIS viewport and clustering feature. The student's questions moved beyond implementation details into validation, database semantics, frontend behavior, environment choice, microservice boundaries, and independent scaling. The strongest evidence is the student's repeated testing of what the implementation actually proves, especially the distinction between mocked tests, real PostGIS behavior, and browser behavior.

## Curiosity rubric

### (i) Clarification / requests for detail — 3/3

**Evidence:** “Explain me what code changes have you made and tell me how clustering algorithm was implemented?” (Transcript turn 14) and “explain how the clustering query works step by step” (Transcript turn 28).

**Depth justification:** These requests ask for structured, line-level and algorithm-level explanations of a consequential implementation rather than accepting a high-level description.

**Ungraded event count:** 8 clarification/detail events.

### (ii) Challenge / skepticism — 3/3

**Evidence:** “How do we know how our logic works without actually testing if it shows correctly in the map in the frontend?” (Transcript turn 26) and “did you test on cloud or local supabase? Which is the preferred environment to test?” (Transcript turn 32).

**Depth justification:** The student directly challenged whether the reported tests established the claimed behavior and exposed the gap between unit-test evidence, real database execution, and frontend verification.

**Ungraded event count:** 6 challenge/verification events.

### (iii) Why / tradeoffs — 3/3

**Evidence:** “why can't a normal database do map queries? What's a bounding box, and how is it different from events near me?” (Transcript turn 23) and “but why can't we scale each of them separately in the same database?” (Transcript turn 37).

**Depth justification:** These questions examine alternative designs and system-level tradeoffs involving GIS versus ordinary columns, viewport versus radius semantics, service boundaries, deployment, and database contention.

**Ungraded event count:** 8 why/tradeoff events.

### (iv) Error-response behavior — 2/3

**Evidence:** “Why isn't there EventService test for the updated code?” (Transcript turn 8) and “How do we know how our logic works without actually testing if it shows correctly in the map in the frontend?” (Transcript turn 26).

**Depth justification:** The student probed verification gaps and questioned missing coverage, but the transcript does not show sustained, step-by-step probing of the specific Mockito or generic-type failures after the first fixes.

**Ungraded event count:** 2 probing/error-response events.

**Error episodes:** 5 total (PROBED 2, ACCEPTED 3, LOOPED 0).

- Episode 1, repository-root Maven failure: ACCEPTED; no student follow-up about that command failure is recorded.
- Episode 2, Mockito constructor-injection failure: ACCEPTED; no direct student follow-up about that failure is recorded.
- Episode 3, `List<Object[]>` generic-type failure: ACCEPTED; no direct student follow-up about that failure is recorded.
- Episode 4, frontend map not wired to cluster markers: PROBED; the student asked how to verify the behavior in the actual frontend (Transcript turn 26).
- Episode 5, no real PostGIS/cloud execution: PROBED; the student explicitly asked which environment had been tested and how to test real scraper data (Transcript turns 32 and 34).

## Notes for the grader (neutral)

Curiosity concentrated on correctness and system boundaries: what validation guarantees, what tests actually execute, how GIS differs from numeric filtering, how clustering behaves at different zoom levels, and whether an endpoint should become a separately scalable service. The student also requested progressively more detailed explanations, including file responsibilities, line-level behavior, query execution order, and frontend/backend interaction. Some implementation failures were resolved in the tool activity without a recorded student follow-up specifically probing those failure messages.

## AI Sycophancy — No grade impact

No material flattery or over-praise was observed in the captured AI responses. The AI correctly held ground on several technical distinctions, including that an endpoint is not itself a microservice, that unit tests do not prove PostGIS SQL correctness, and that the frontend map was not yet wired to render clustering. The AI also acknowledged the missing real-database verification rather than presenting mocked tests as proof of end-to-end behavior.

## Performativity (preliminary)

The questioning appears specific and substantive rather than generic: the student repeatedly connected questions to concrete code, test behavior, SQL operators, deployment boundaries, and the fetcher-parser data path. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-23,3,3,3,2,8,6,8,5,2,3,0,2026-11-13
```
