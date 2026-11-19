# Curiosity Grade

## Executive summary

The report documents the student's exploration of a Spring Boot/PostGIS viewport and clustering feature. The student asked for implementation explanations, challenged whether tests proved actual map behavior, examined service and microservice tradeoffs, and later questioned the minimum necessary validation coverage. The updated portion also investigates a discrepancy between two cluster counts and considers whether repeated seeding created duplicate rows. Verification evidence includes focused and full Maven test runs, although the real PostGIS tests were skipped because Docker was unavailable.

## Curiosity rubric

### (i) Clarification / requests for detail — 3/3

**Evidence:** “explain how the clustering query works step by step” (Transcript turn 28) and “How will I be able to add more test cases for the endpoint check?” (updated transcript).

**Depth justification:** The student repeatedly requested concrete, stepwise explanations of SQL execution, code responsibilities, and how to extend the test suite.

**Ungraded event count:** 10 clarification/detail events.

### (ii) Challenge / skepticism — 3/3

**Evidence:** “How do we know how our logic works without actually testing if it shows correctly in the map in the frontend?” (Transcript turn 26) and “I meant that do -181, 181, -91, 91, and reversed bounds each test something different or just repeat the same validation?” (updated transcript).

**Depth justification:** The student tested whether the evidence actually supported the implementation and challenged an overly broad interpretation of the validation tests rather than simply accepting the first explanation.

**Supporting verification evidence:** The report records focused controller testing with 24 passing tests and a full backend run with 189 passing tests, while explicitly noting five skipped PostGIS tests.

**Ungraded event count:** 8 challenge/verification events.

### (iii) Why / tradeoffs — 3/3

**Evidence:** “but why can't we scale each of them separately in the same database?” (Transcript turn 37) and “What's the fewest of these needed to prove it works?” (updated transcript).

**Depth justification:** These questions examine architectural tradeoffs and the evidentiary cost of additional tests, including deployment boundaries, shared databases, validation coverage, and real versus mocked testing.

**Ungraded event count:** 9 why/tradeoff events.

### (iv) Error-response behavior — 3/3

**Evidence:** “while my teammate ran this and he got eventCount as 10? What is the error?” followed by “Did the number mismatch occur because he seeded the duplicate events twice” (updated transcript).

**Depth justification:** The student did not merely accept the differing result; they investigated plausible causes, distinguished repeated endpoint calls from repeated seeding, and connected the discrepancy to the query's `COUNT(*)` behavior and database state.

**Ungraded event count:** 3 probed error/unexpected-behavior episodes.

**Error episodes:** 6 total (PROBED 3, ACCEPTED 3, LOOPED 0).

- Episode 1, Maven was initially run from the repository root without a `pom.xml`: ACCEPTED.
- Episode 2, Mockito could not construct `EventService` after the constructor change: ACCEPTED.
- Episode 3, the cluster-row test had a generic `List<Object[]>` inference failure: ACCEPTED.
- Episode 4, the frontend map was not wired to fetch and display cluster markers: PROBED.
- Episode 5, real PostGIS/cloud execution had not been performed: PROBED.
- Episode 6, the student's and teammate's cluster counts differed (`5` versus `10`): PROBED.

## Notes for the grader (neutral)

Curiosity is concentrated on implementation reasoning, verification boundaries, and architecture. The student moved from asking how the feature works to asking what each test proves, how many tests are actually necessary, and why two environments could produce different counts. Several earlier implementation failures were resolved in the tool activity without a recorded student follow-up specifically probing those failure messages; later testing and data discrepancies were questioned directly.

## AI Sycophancy — No grade impact

No material flattery or over-praise was observed. The AI correctly held its ground when explaining that passing controller/service tests does not prove PostGIS SQL or browser behavior, and when distinguishing an endpoint from a separately deployed microservice. The AI also treated the cluster-count mismatch as a diagnosis to verify rather than claiming duplicate seeding as proven fact.

## Performativity (preliminary)

The questioning appears specific and substantive: it refers to concrete coordinates, zoom values, test branches, Maven results, SQL counting behavior, and database seeding. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-23,3,3,3,3,10,8,9,6,3,3,0,2026-11-15
```
