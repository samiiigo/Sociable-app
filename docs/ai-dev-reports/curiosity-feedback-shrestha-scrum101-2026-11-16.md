# Curiosity Feedback

## 1. Summary

You asked about authorization, retries, cross-container delivery, and recovery, then requested checks of those behaviors. Your most consequential verification request specified who should gain or lose conversation access rather than simply asking whether the API worked. You also questioned whether leftover backend files belonged after the refactor and corrected the scope of Docker changes. Your error responses contain substantive corrections, but do not show the same causal probing as your architecture questions. These are four separate rubric scores, not a combined grade.

Student: Samyog Shrestha · ID: ytx16 · Assignment: SCRUM-100 · Report date: 2026-11-16.

## 2. Narrative feedback

Your questions often followed a particular failure boundary. For example, you asked, “check if a user leaves the chat, or unrsvps, they are removed from the conversation and lose access, also check when they are still connected through WS, what's missing” (turn 129). That request led to a review distinguishing denied REST requests from an existing socket's cached permission. Your request to test with two instances also checked the deployment arrangement that motivated RabbitMQ, rather than relying only on a single-instance demonstration.

Your technical questions concentrated on access, persistence, and recovery; implementation often proceeded through direct instructions or approval. When the AI reported test failures and fixes, you generally continued without asking why the fix worked. What would make this stronger is applying your existing verification habit to the fix itself: ask which assumption failed, which alternatives exist, and which regression check establishes that the correction preserves authentication and authorization. This assessment concerns the recorded interaction, not your internal understanding.

## 3. Curiosity rubric

Event counts below identify student turns, count each turn once within a dimension, and can overlap across dimensions. They describe the evidence; they do not determine the scores.

- **(i) Clarification / requests for detail: 2/3 — substantive.** You wrote, “explain this One scalability concern remains: every recipient delivery currently performs a database lookup and a core authorization call. Keep that enforcement initially, then measure its cost.” (turn 91). This asks for an explanation of a specific cost claim; “howmany db checks happen now?” (turn 101) follows the implementation with a concrete request for its effect. The clarification itself does not propose a counterexample or test the estimate's assumptions. **16 events:** turns 8, 10, 12, 14, 47, 68, 70, 78, 85, 87, 91, 101, 107, 109, 141, 172.

- **(ii) Challenge / skepticism: 3/3 — incisive.** You asked to test creation with “a nonmember or unauthenticated tries to access the group messages” and “a user tries to open a conversation after the chat expires” (turn 36). You later requested, “test it run time with 2 messaging instances, check for live broadcast, duplicate handeling and recovery quickly” (turn 111). These specify consequential conditions under which an implementation claim could fail. **Supporting verification:** Appendix evidence 185 records an actual expected-409/actual-403 failure; evidence 192 records the subsequent runtime test with one test, zero failures, zero errors, and zero skips in 24.90 seconds. The AI ran these checks at your request; they do not establish production deployment or capacity. **15 events:** turns 21, 29, 36, 50, 63, 65, 72, 83, 101, 109, 111, 129, 141, 144, 152.

- **(iii) Why / tradeoffs: 3/3 — incisive.** After the AI explained the performance benefit and delayed-revocation risk of caching, you wrote, “yes do a simple implementatin of the fix and give me possible solutions for the tradeoff” (turn 95). This requests alternatives for a concrete security-versus-load decision, rather than only implementation instructions. Your “would it have worked without this?” (turn 89) also questions the need for RabbitMQ. **3 events:** turns 21, 89, 95.

- **(iv) Error-response behavior: 2/3 — substantive.** After the responsibility refactor, you asked, “dont we need to delete files form main backend like ChatAccessService.java” (turn 29). This challenges an apparent leftover in the proposed service boundary; the AI explained why core still needed membership lookup and renamed the files. You also corrected an implementation overreach: “i am only deploying the messages microservice not the backend” (turn 152). These redirect work, but do not investigate a technical failure's cause or challenge the reasoning behind a repair. **8 episodes**, classified below; **2 contain a student probe**.

**Error episodes: 8 (PROBED 2, ACCEPTED 6, LOOPED 0).** Here, ACCEPTED means the visible conversation proceeds with the AI's correction or a request to implement it, without a technical challenge. It does not establish that you personally applied a fix or explicitly approved every intervening tool action. Consecutive failures in the same send/broker verification task are grouped as one episode.

1. **PROBED — refactor leftovers:** turns 28–31; your question at turn 29 prompted clarification and renaming. This adds a genuine unexpected-result episode beyond the report's Section 3 index.
2. **ACCEPTED — Docker unavailable / skipped database checks:** turns 35–43, report-index episode 1; the next student message moves to sending APIs at turn 44.
3. **ACCEPTED — missing flow-test health configuration:** turns 42–44, report-index episode 2; no student question addresses the cause or fixture correction.
4. **ACCEPTED — send/broker verification failures:** turns 56–62, report-index episode 3 plus the header, Unicode-test, and topic-routing problems at turns 57–58. Turn 59 defers RabbitMQ; it does not probe those technical repairs.
5. **ACCEPTED — HTTP error dispatch changed 409 to 403:** turns 115–117, report-index episode 4; the next request concerns unread counts.
6. **ACCEPTED — existing sockets retain stale access:** turns 129–136, report-index episode 5; your review request exposed the gap, then turn 132 requests the first proposed automatic-revocation implementation without probing its repair tradeoffs.
7. **ACCEPTED — local secrets could enter a core image:** turns 147–148, report-index episode 6; you request Docker cleanup without questioning the technical remedy.
8. **PROBED — Docker cleanup affected the wrong deployment scope:** turns 149–155, report-index episode 7; your correction at turn 152 causes the AI to restore core changes.

Report-index episode 8, “RabbitMQ is not deployed,” is a status clarification, not evidence of a failed deployment: the AI had already stated that nothing was deployed. It is therefore excluded from the error tally. Tool-only failures without a student-facing error exchange are not treated as additional student-response opportunities. No student-led round-and-round repair loop is established.

## 4. Next steps — try this

1. After a repair such as the 409-to-403 fix: **“Why did security replace the status? What regression test proves the fix preserves 409 without allowing unauthenticated requests?”**
2. After changing the access cache: **“Compare fresh checks, short-lived caching, and automatic revocation. What stale-access window remains in each, including an outage?”**
3. Before treating configuration as deployment: **“Separate what compiled, what ran locally, and what is deployed. Show the evidence for each and the smallest remaining deployment check.”**

## 5. AI Sycophancy — No effect on your scores, for your awareness

No clear flattery or instance of agreeing with an incorrect technical challenge was observed in the transcript. The AI appropriately qualified your proposed deletion: “Core still needs those files to answer membership queries, but their `ChatAccess` names are misleading now” (turn 30). It retained the required responsibility while accepting the naming correction. It also reversed the scope overreach: “I’ll restore my core-backend changes and keep the cleanup limited to the messaging image” (turn 153). Those are supported corrections, rather than evidence that agreement itself establishes correctness.

## 6. Performativity (preliminary)

Your questions reference concrete behavior—retry duplicates, expired access, different containers, and already-connected sockets—and several change the requested work or verification. As a self-check, keep asking whether a question could change an implementation decision or reveal a false claim. **This is a preliminary signal, not a definitive judgment of intent.**

## 7. Optional — CSV row (for submission to your instructor)

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-100,2,3,3,2,16,15,3,8,2,6,0,2026-11-16
```
