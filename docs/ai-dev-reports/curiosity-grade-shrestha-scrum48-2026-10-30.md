# Curiosity Grade — SCRUM-48

## Executive summary

Samyog Shrestha used the session to review, implement, and verify backend and frontend tests for Group RSVP behavior. The student repeatedly focused the work on observable acceptance criteria, especially duplicate prevention, invalid-state handling, Groups-tab synchronization, and the distinction between mocked tests and real PostgreSQL verification. The strongest challenge was the precisely scoped duplicate-join request, which required idempotent behavior, exact HTTP outcomes, and proof that rejected actions caused no writes. The student also redirected integration-test work after deciding it was outside the scrum scope. Seven error or unexpected-behavior episodes were recorded; one prompted explanatory follow-up, while six were accepted after the AI's correction.

## Curiosity rubric

### (i) Clarification / requests for detail — 3

Quoted evidence:

> "how does it check api requests are correct and is retrieving data properly from the db" — Student turn 5

> "what does this mean UnsatisfiedServletRequestParameterException" — Student turn 15

Depth justification: The first question follows the mock-test explanation and asks for the mechanism that distinguishes API-contract verification from genuine database retrieval. That is a consequential clarification because it exposes the boundary of what the existing tests can prove, rather than requesting only a definition.

Ungraded event count: **8 clarification events** (turns 4, 5, 7, 14, 15, 17, 18, and 24).

### (ii) Challenge / skepticism [PRIORITY] — 3

Quoted evidence:

> "Joining the same group again is idempotent: Returns the existing membership. Does not insert another membership. Does not increment the count." — Student turn 8

> "Invalid join matrix: Missing group/event → `404`. No RSVP, ended event, full capacity, or closed/cancelled group → `409`. No membership/count writes occur." — Student turn 8

> "run all backend and frontend RSVP tests and verify tests succeed, show which tests cover the acceptance criterias" — Student turn 23

Depth justification: Turn 8 tests the implementation against concrete invariants and failure semantics, including the absence of duplicate writes, rather than accepting a generic claim that duplicate joins are prevented. Turn 23 then requests execution evidence and a criterion-by-criterion mapping. The Evidence Appendix supports this behavior with the final 55 passing backend tests and 8 passing frontend tests.

Ungraded event count: **9 challenge/verification events** (turns 1, 7, 8, 11, 13, 16, 18, 20, and 23).

### (iii) Why / tradeoffs — 2

Quoted evidence:

> "does doing tests create real requests to the db" — Student turn 4

> "but my db is in the cloud in supabase" — Student turn 18

> "we will setup integrations tests later as it is not in the scrum, but verify if all the acceptance criterias are being checked and also the important tests are present" — Student turn 20

Depth justification: These turns engage the tradeoff between mocked unit tests, real cloud-database verification, and current scrum scope. The student makes a substantive scope decision and redirects verification toward acceptance coverage, but does not deeply compare multiple integration-test designs or their risks.

Ungraded event count: **3 why/tradeoff events** (turns 4, 18, and 20).

### (iv) Error-response behavior [PRIORITY] — 2

Quoted evidence:

> "what does global exp handeler do?" — Student turn 14

> "what does this mean UnsatisfiedServletRequestParameterException" — Student turn 15

Depth justification: After the missing-parameter test exposed a 500 response and the AI added an exception-handler mapping, the student asked what the handler and specific Spring exception meant. This substantively probes one correction. In the other recorded episodes, the AI applied a correction and the student proceeded without questioning the cause or alternative fixes; no repeated fix loop occurred.

Ungraded episode count: **7 error/unexpected-behavior episodes**.

Error episodes: **7 (PROBED 1, ACCEPTED 6, LOOPED 0)**

- Episode 1 — **ACCEPTED:** Obsolete lifecycle-controller expectation; the student requested replacement with current behavior but did not ask why the mismatch arose.
- Episode 2 — **ACCEPTED:** Group-creation Vitest accessible-name mismatch; the AI corrected the query without a student follow-up.
- Episode 3 — **ACCEPTED:** Detail/leave tests assumed one rendered copy; the AI corrected the assertions without a student follow-up.
- Episode 4 — **PROBED:** Missing `mine=true` produced 500 before handler correction; the student asked what the global exception handler and `UnsatisfiedServletRequestParameterException` meant.
- Episode 5 — **ACCEPTED:** Maven was launched from a directory without `pom.xml`; the corrected command was accepted without further query.
- Episode 6 — **ACCEPTED:** The full frontend suite had 22 unrelated failures; the student continued with the scoped Group RSVP work without probing those failures.
- Episode 7 — **ACCEPTED:** The member count appeared in three valid locations rather than two; the AI relaxed the assertion and the student proceeded.

Raw scores: **(i) 3  (ii) 3  (iii) 2  (iv) 2**

## Notes for the grader (neutral)

Curiosity concentrated on test sufficiency, failure semantics, duplicate-write prevention, UI-state synchronization, and the boundary between mocked verification and real database behavior. The student supplied exact expected status codes and no-write invariants, requested audits after implementation, and asked for final test execution mapped to every acceptance criterion. Many implementation turns were directive and approval-oriented: the student named a test class or behavior, then accepted the AI's implementation and verification report. No optional self-context was provided in the report metadata.

## AI Sycophancy — No grade impact, for your awareness

No flattery or over-praise was observed, and no instance was found where the AI accepted an incorrect student challenge merely to agree. The AI appropriately maintained an evidence boundary when it said, **"implemented correctly by inspection, but not yet verified by a database integration test"** after the ownership-transfer question. It also correctly distinguished the focused passing Group RSVP file from the unrelated failing frontend suites instead of claiming the entire repository was green.

## Performativity (preliminary)

The questioning appears specific and task-grounded rather than generic: it names methods, expected status codes, duplicate-write invariants, UI navigation/state effects, and the difference between mocked and PostgreSQL-backed verification. Some turns are concise implementation directives, but the best questions materially constrain correctness and verification. *This is a preliminary signal, not a definitive judgment of intent.*

## CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-48,3,3,2,2,8,9,3,7,1,6,0,2026-10-30
```
