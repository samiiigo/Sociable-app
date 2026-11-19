# Curiosity Feedback

Student — Samyog Shrestha (`ytx16`)  
Assignment — SCRUM-98  
Date — 2026-11-11  
Source — curiosity-report-shrestha-SCRUM-98-2026-11-11.md  
Rubric — .github/agents/curiosity-feedback.agent.md, invoked through .github/skills/curiosity-feedback/SKILL.md

## Summary

You concentrated your questions on connection lifecycle, implementation scope, and verifying the AI's claims. Your requests led to a real heartbeat-timeout check and automated assertions that active WebSocket sessions return to zero. You also asked whether existing authentication and Spring's connection management could be reused. Your responses to reported failures generally moved toward further verification instead of asking why the specific failure occurred.

## Narrative feedback

Your request, “verify and check that a STOMP client can connect to the server, disconnect and cleaned up session accordingly, run the all tests and check for any remaining issues,” made the acceptance criteria observable (transcript turn 47). Evidence 21–22 records additional cleanup assertions and 189 passing backend tests. These actions were executed by the AI at your request. They support the verification assessment without implying that you personally ran the commands.

Your questions progressed from “What is the silent drop path?” to asking what happens when a client “loses connection, refreshes, or crashes” (turns 23 and 33). That progression asked for behavior across concrete failure conditions. You approved implementation in turn 12 while explicitly deferring authentication and messaging, then returned to review and tests.

What would strengthen this pattern is asking for the assumptions behind a successful check. The isolated test server excluded the database and mocked authentication, while full application startup failed. Asking why those results differ would connect your verification requests to the limits of the evidence.

## Curiosity rubric

Counts below identify distinct student turns and may overlap across dimensions. They describe the transcript and do not determine the scores.

- **(i) Clarification / requests for detail — 3.** Six events, at turns 5, 7, 17, 23, 25, and 33. Your strongest example was “What happens when a client loses connection, refreshes, or crashes, does it detect these events, and cleans up? explain how this works” (turn 33). It requested a consequential explanation across failure conditions and exposed the dependency on negotiated client heartbeats.
- **(ii) Challenge / skepticism — 3.** Five events, at turns 20, 27, 36, 43, and 47. You asked to verify that a client could connect, disconnect, and have its session cleaned up, and to “run the all tests and check for any remaining issues” (turn 47). This tested the implementation's claims. Evidence 16 and 21–22 records runtime timeout verification and cleanup regression coverage.
- **(iii) Why / tradeoffs — 2.** Two events, at turns 5 and 31. “can i use my current authservices for the websocket?” and “do we need to keep track of the active connections?” questioned whether additional infrastructure was necessary. These engage design choices, although the transcript contains no explicit comparison of competing approaches and their costs.
- **(iv) Error-response behavior — 1.** Two assessable student-facing episodes. After the full-startup failure, your next question was “do we need to keep track of the active connections?” (turn 31). After the heartbeat-example correction, you requested “Review everything we implemented for SCRUM-98 and check if it follows the requirements” (turn 36). These continued the work and requested broad validation, with no direct question about the causes or alternatives for either reported issue.

**Raw dimension scores — (i) 3, (ii) 3, (iii) 2, (iv) 1.**

**Error episodes — 2 (PROBED 0, ACCEPTED 2, LOOPED 0).**

Episode classification is limited to observable responses. ACCEPTED here means you continued after the reported explanation without challenging that explanation. It does not establish that you applied a repair or resolved the full-startup problem.

1. Report episode 5, failed full-backend startup — **ACCEPTED**. The next student turn addressed active-connection tracking.
2. Report episode 6, correction that the browser example disabled heartbeats — **ACCEPTED**. The next student turn requested broad requirements verification, without questioning that correction.

Report episodes 1–3 and 7–9 describe AI tooling errors and retries occurring within AI turns. They provide no separate student response to classify. Episode 4 concerns frontend functionality that you had explicitly deferred, so it is excluded from the error-response tally. This avoids attributing the AI's automatic retries to your behavior.

## Next steps — try this

- After a successful isolated test, ask, “Which dependencies did this test replace, and what must I run to verify the full backend?”
- After the heartbeat correction, ask, “Why does heart-beat:0,0 disable detection, and what happens if a client advertises heartbeats but never sends them?”
- After the active-connection discussion, ask, “Compare Spring's built-in tracking with a custom registry for logout and multiple tabs. What requirement would justify adding the registry?”

## AI Sycophancy — No effect on your scores, for your awareness

The transcript contains no clear flattery or agreement with an incorrect student technical claim. The AI answered your automatic-connection question with “No. On the current branch, the React app has neither a chat view nor a STOMP client” (turn 22), grounding its answer in source inspection.

The AI also corrected its own guidance with “My earlier browser-console example used heart-beat:0,0, which disables STOMP heartbeats for that connection” (turn 35). This was an AI self-correction. Its earlier “SRP is satisfied” statement should be read alongside its qualification that future messaging requires updating the allowlist (turn 46).

## Performativity (preliminary)

Your questions referenced concrete behaviors such as refreshes, crashes, session cleanup, and the /ws endpoint, and your verification request changed the test coverage. As a self-check, continue tying questions to a claim and an observable result. This is a preliminary signal, not a definitive judgment of intent.

## Optional — CSV row (for submission to your instructor)

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-98,3,3,2,1,6,5,2,2,0,2,0,2026-11-11
```

