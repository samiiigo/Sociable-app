# Curiosity Grade

## Executive summary

The student worked on frontend unit tests for profile editing with Vitest and React Testing Library. Their questions moved from selecting the appropriate test framework to designing observable assertions for edited fields, interest toggles, image cancellation/undo behavior, service mocks, and profile reload persistence. The strongest questioning examined whether the tests verified useful behavior rather than merely matching implementation details, and connected a previously observed default-profile bug to a fresh-load test. No test command was run in the evidence appendix.

## Curiosity rubric

### (i) Clarification / requests for detail — **2/3**

**Evidence (Transcript turn ~6):** “Can you show me how to mock authentication and fetch requests for profileService?”

This requests concrete implementation detail and identifies the two dependencies whose behavior needs to be controlled. It engages the testing approach beyond a generic request for help, but does not itself expose a consequential gap or require an alternative design.

Ungraded event count: **3 events**.

### (ii) Challenge / skepticism — **3/3**

**Evidence (Transcript turn ~14):** “are we testing useful behavior, or just making mocks return exactly what the implementation expects?”

This directly challenges the validity of the proposed tests and distinguishes meaningful behavioral testing from tautological mock-based testing. It is consequential because it redirects the standard for what the tests should assert.

Ungraded event count: **1 event**.

### (iii) Why / tradeoffs — **2/3**

**Evidence (Transcript turn ~14):** “are we testing useful behavior, or just making mocks return exactly what the implementation expects?”

The question probes the tradeoff between isolated unit-test mocks and tests that establish useful behavior. It is substantive, although it does not further compare specific alternative test designs or explain why one testing boundary should be preferred.

Ungraded event count: **1 event**.

### (iv) Error-response behavior — **3/3**

**Evidence (Transcript turn ~16):** “We previously had a problem where the picture and information showed defaults after logging in again. how would u verify that in the test?”

The student connected an unexpected regression to a specific verification strategy: testing a fresh load/remount and checking persisted profile values rather than only local edit state. This is a consequential probe that redirects testing toward the login/profile-loading boundary.

Error episodes: **1 (PROBED 1, ACCEPTED 0, LOOPED 0)**.

## Notes for the grader (neutral)

Curiosity concentrated on test validity, observable UI behavior, service-boundary mocking, and persistence after a fresh profile load. The student also requested direct implementation guidance for framework selection and test construction. The evidence appendix records repository inspection and file reads, but no executed test or build result.

## AI Sycophancy — No grade impact, for your awareness

- No material flattery or over-praise from the AI was observed in the report.
- No instance was observed where the AI caved to an incorrect student challenge.
- The AI appropriately accepted and addressed the student’s concern that mocks could merely reproduce implementation expectations, explaining that assertions should target observable behavior and request construction.

## Performativity (preliminary)

The questioning appears specific and task-connected rather than purely performative. In particular, the student asked about exact `aria-pressed` values, exact callback invocation count, request mocking boundaries, and a concrete prior persistence failure. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-54 Create unit tests for editing profile information,2,3,2,3,3,1,1,1,1,0,0,2026-10-30
```
