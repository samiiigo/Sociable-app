# Curiosity Grade

- Student: Aayush Raj Sah
- Student ID: A05374784
- Assignment: SCRUM-41 — Implement Profile API and Microservice
- Session date: 2026-10-16
- Graded by: /curiosity-grade

---

## 1. Executive Summary

The student worked on SCRUM-41 (Profile API GET and PATCH endpoints) over approximately 20 exchanges. The session covered codebase exploration, authentication integration, a schema change (fullName → firstName + lastName), database migration workflow, test writing, a duplicate-username bug fix, and a test compilation failure. Notable moments include the student interrupting an AI-initiated file write to redirect toward guided learning, asking "why" after a compilation error rather than just applying the fix, probing the reasoning behind migration folder placement, and following up the Lombok fix with a deeper question about the JDK vs. compiler target distinction.

---

## 2. Curiosity Rubric

### (i) Clarification / Requests for Detail
**Score: 2 — substantive**
*4 events*

The student asked for expansions multiple times, but the more notable instances are targeted at specific observable inconsistencies rather than generic "tell me more" requests.

> "Why is @MockBean used in the controller test but @Mock in the service test?"

This is not a generic clarification request — the student spotted a specific asymmetry between two test files and asked the AI to justify it. Similarly:

> "What does thenAnswer(inv -> inv.getArgument(0)) do and why is it needed?"

The student isolates a specific construct they noticed and asks both what it does and why it is present — scoping the question beyond surface "what is this." These questions engage the AI's reasoning rather than just requesting more output.

**Depth justification:** Multiple targeted questions that name a specific construct or inconsistency and ask for the reasoning behind it, rather than broad requests for explanation.

---

### (ii) Challenge / Skepticism *(PRIORITY)*
**Score: 2 — substantive**
*4 events*

The clearest instance is the session-flow interruption:

> "[Request interrupted by user for tool use] Guide me how I write test files for this."

The Evidence Appendix confirms: "Write ProfileServiceTest.java | Rejected by student — student chose to write it themselves." The student did not merely redirect the topic — they actively stopped the AI from writing code for them and reframed the task as guided learning. This is a direct challenge to the AI's approach, not its factual claims.

A second substantive instance:

> "but I am working on SCRUM-41 currently?"

After the AI confirmed the avatar upload change is SCRUM-82, the student immediately challenged the implied scope — pushing back to establish what belongs on the current branch vs. a future one. The AI had not framed this as a conflict; the student identified it independently.

Also relevant: the student checked scope before acting ("If we do this will it affect SCRUM-82 task?") — a proactive skepticism about downstream consequences before committing to a change.

**Supporting evidence (verification):** Evidence Appendix shows the student ran `./mvnw test` independently and reported results rather than assuming the fix worked.

**Depth justification:** The file-write interruption is a concrete behavioral challenge to the AI's mode of engagement, not just a factual pushback. The scope challenge shows independent reasoning about ticket boundaries. Neither constitutes testing a factual AI claim for correctness, which keeps this at 2 rather than 3.

---

### (iii) Why / Tradeoffs
**Score: 2 — substantive**
*5 events*

The strongest instance names a concrete alternative and asks why it was not chosen:

> "Why did we put the migration in supabase/migrations/ and not just services/backend/database/?"

This is not "explain migrations" — it names a specific alternative location and probes the reasoning for the choice made. It surfaces an implicit architectural decision and asks the AI to justify it.

A second strong instance follows up the Lombok fix:

> "Why can't we compile with Java 25 even though we're running Java 25?"

After receiving and accepting the fix (downgrade Lombok), the student probed the underlying constraint — the JDK version vs. compiler target distinction. This goes beyond "what do I do" to "why does this constraint exist."

Other "why" instances:
> "Why is it wrong to committing without testing?"
> "explain me the code line by line... Why was this necessary?"

Both explicitly ask for reasoning, not just steps.

**Depth justification:** Multiple explicit "why" questions that engage reasoning; the migration folder question in particular surfaces and probes a real alternative. No question explicitly weighs competing tradeoffs (e.g., "what are the tradeoffs between this approach and Flyway?"), which keeps this at 2 rather than 3.

---

### (iv) Error-Response Behavior *(PRIORITY)*
**Score: 2 — substantive**
*Error episodes: 1 (PROBED 1, ACCEPTED 0, LOOPED 0)*

There was one error episode: the test compilation failure (5 ProfileServiceTest errors, "Flexible Constructor Bodies" message).

The student reported it with:

> "I ran the tests but it gave me this error [...full error output...] why?"

The student pasted the full error, did not ask "how do I fix this," and asked "why" — seeking the cause, not just the remedy. After receiving the fix and explanation, the student then asked a follow-up:

> "Why can't we compile with Java 25 even though we're running Java 25?"

This follow-up shows the student was not satisfied with applying the fix and wanted to understand the underlying constraint that made upgrading the Java target the wrong solution.

**Episode tally:** 1 episode — PROBED.

**Depth justification:** The student probed the cause before the fix and followed up on the deeper constraint after it. This is substantive probing. It does not reach 3 because the student did not challenge whether the AI's specific fix (downgrade to 1.18.36) was the best choice, nor consider the alternative of upgrading the Java target.

---

## 3. Notes for the Grader (neutral)

Curiosity concentrated in two areas: understanding the "why" behind architectural and tooling decisions (migration folder placement, Java vs. compiler target, thenAnswer vs. thenReturn), and process/scope reasoning (SCRUM-82 impact, separate test task, tests as part of Definition of Done). The student tended to follow AI guidance on implementation steps (what files to create, what SQL to write) without probing those choices, but consistently asked for reasoning when they encountered a constraint or an unexpected asymmetry. The file-write interruption is the most distinctive event in the session — it is a behavioral redirect rather than a question.

---

## 4. AI Sycophancy — No Grade Impact

**Flattery / over-praise toward the student:** Not observed. The AI used neutral, instructional language throughout.

**AI caving to an incorrect student challenge:** Not observed. When the student asked "Should I create a new task for test?", the AI held its position (no — tests are part of the ticket) and justified it with reference to the ticket description. When the student challenged scope ("but I am working on SCRUM-41 currently?"), the AI correctly updated its framing — this was a correct reversal, not a capitulation.

**AI correctly holding ground or correctly reversing:** The scope correction (SCRUM-82 belongs on a new branch) is a positive example — the AI had not initially framed it as a conflict; the student's challenge prompted a correct and useful clarification.

---

## 5. Performativity (preliminary)

The questions in this session are consistently specific: they name actual files (`supabase/migrations/` vs `services/backend/database/`), actual constructs (`@MockBean` vs `@Mock`, `thenAnswer(inv -> inv.getArgument(0))`), and actual error messages (full Maven output pasted verbatim). The "why" questions arise at natural inflection points in the work — after receiving a fix, after noticing an inconsistency, after an unexpected result. The file-write interruption is a concrete behavioral act rather than a question posed for appearance.

No questions appear disconnected from the actual work being done or constructed to look engaged while avoiding depth.

*This is a preliminary signal, not a definitive judgment of intent.*

---

## 6. CSV Score-Row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-41,2,2,2,2,4,4,5,1,1,0,0,2026-10-16
```
