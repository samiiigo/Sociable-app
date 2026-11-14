# Curiosity Feedback

Student: Samyog Shrestha · Student ID: ytx16 · Assignment: SCRUM-100  
Report: `curiosity-report-shrestha-scrum100-2026-11-13.md`  
Assessment date: 2026-11-13

## 1. Summary

Your strongest questions examined architectural consequences: whether one broker limits scaling and whether separate databases justify their complexity. You also requested a repository check against the ticket, which led the AI to identify missing REST authentication and database connectivity. Your clarification questions followed the token lifecycle from generation through reconnection and logout. One student-reported unexpected behavior gave an observable error-response opportunity; the remaining indexed failures were handled by the AI. The scores below assess your questions, not the number of messages or the amount of code produced.

## 2. Narrative feedback

You connected proposed designs to constraints in your actual app. Asking, “can we use our existing authentication to make a simple implementation? or is the token system good?” (turn 45) requested an alternative before implementation. Your question about handling two databases before applying migrations (turn 92) similarly put complexity into the decision rather than treating a separate microservice as an automatic reason for a separate database.

Your questioning concentrated on architecture, authentication, and scope. Requests such as “okayy implement this auth” (turn 73) approved a described plan; that approval is distinct from evidence of debugging or verification. What would make the work stronger is specifying an expected result and a failure case before accepting a readiness claim. The appendix records AI-run tests and probes, including skipped Docker cases; it does not establish that you personally ran those commands or independently diagnosed their failures.

## 3. Curiosity rubric

Four raw scores: **(i) 2 · (ii) 3 · (iii) 3 · (iv) 2**. No composite is calculated.

### (i) Clarification / requests for detail — 2 / 3

> “how will the token be genrated and where will it be saved?” — turn 41
>
> “dosnt the tokens need to be generated for each connection” — turn 61

These are substantive follow-ups about token storage and connection lifetime. They narrow the explanation needed; the clarification itself does not establish a counterexample or independently expose an implementation error.

**23 events:** turns 7, 22, 24, 26, 28, 32, 36, 38, 41, 43, 55, 57, 59, 61, 63, 65, 67, 69, 78, 90, 105, 119, 127.

### (ii) Challenge / skepticism — 3 / 3

> “so now that we setup messaging as microservice, is there going to be just one rabbitmq instance? and is that the limiting factor?” — turn 30
>
> “review th current repo and tell me if everything is done?” — turn 109

The broker question tests a consequential assumption behind the scaling design: adding messaging replicas does not remove a shared dependency's limits. The later ticket-based audit requested verification rather than accepting earlier completion wording. The AI identified the specific missing REST and database pieces in turns 111–113; those discoveries should not be attributed to you personally.

**13 events:** turns 10, 13, 30, 61, 71, 80, 82, 88, 94, 101, 109, 122, 132.

**Supporting verification:** appendix entries 87–91 distinguish passing tests from a packaging failure; entries 115 and 122 record the cloud-health check and REST test results. These support the requested verification process, but they are AI-executed evidence, not proof that you performed those runs yourself.

### (iii) Why / tradeoffs — 3 / 3

> “I haven’t applied the migrations yet so there is still room to make the new db. The question is if it will be crop complex for our current app to Handel two databases” — turn 92

This weighs a real architectural alternative against current implementation cost while the decision is still reversible. Turn 45's existing-authentication-versus-token question provides another substantive comparison. The score reflects the consequence and specificity of these questions, not their frequency.

**12 events:** turns 15, 30, 34, 45, 53, 80, 82, 86, 90, 92, 103, 130.

### (iv) Error-response behavior — 2 / 3

> “yes it responds to the requests from the client side without the backend, is it how it is suppose to work” — turn 13

You reported an observed result that differed from your expectation and asked for an explanation instead of immediately requesting a patch. That is substantive probing. The exchange does not go on to define or run a contrasting case that separates transport connectivity from authenticated access, so the observed response does not reach the incisive anchor.

**1 observable student-response episode:** report Section 3, Episode 1 — **PROBED**.

**Error episodes: 1 (PROBED 1, ACCEPTED 0, LOOPED 0).**

Report Section 3 also lists four AI/tool-only incidents: sandbox loopback restrictions, Docker unavailability, a token-test assertion error, and JAR packaging problems. No immediate student debugging response is captured for those incidents. They are excluded from this response tally rather than treating silence as acceptance or attributing the AI's retries to you.

Event counts are descriptive: one student turn counts once within a dimension, and a turn may serve more than one dimension. Implementation directives and routine approvals are not counted as curiosity events.

## 4. Next steps — try this

1. **Turn the unexpected connection into a controlled comparison.** Following turn 13, try: “With core stopped, which of HTTP upgrade, STOMP CONNECT, and group subscription should succeed with a valid token? Repeat with missing and expired tokens and explain each result.”
2. **Require the pending cross-replica evidence.** Following turns 30 and 88, try: “Run the existing RabbitMQ integration tests with Docker available. Show what proves delivery between different instances, and report failures and skips separately from passes.”
3. **Make the database tradeoff measurable.** Following turns 92 and 103, try: “For our expected message rate and group sizes, what measured result would justify separating the databases? State the assumptions and one test we can run before changing the design.”

## 5. AI Sycophancy — No effect on your scores, for your awareness

No clear flattery or case of the AI yielding to an incorrect technical challenge is evident in the report. When you questioned whether conversation access control was necessary, the AI held its position: “Yes—for private group chat, conversation access control is essential.” (turn 83). It also corrected the token-per-connection assumption: “Each connection must present a valid token, but the token doesn’t have to be newly generated for every connection.” (turn 62).

The cloud-configuration response preserved the distinction between a preference and a technical requirement: “Cloud hosting still requires a database URL, username, and password—but they don’t have to use `.env`.” (turn 121). That changes the configuration approach without endorsing the idea that cloud hosting eliminates credentials.

Watch the completion wording in turn 134: “The implementation is complete for the scope we agreed on, with RabbitMQ verification still pending.” It is qualified, not proof of production readiness. Ask for the deferred-scope list and the actual integration result before interpreting that sentence as ticket closure. This is a confidence-calibration caution, not a finding of flattery or an adjustment to your scores.

## 6. Performativity (preliminary)

Your questions name concrete choices—two ports, a shared broker, token renewal, and migration timing—and several affect the next implementation step. Those features make the recorded questioning read as specific and substantive. As a self-check, continue tying questions to a decision or observable result rather than to a request for reassurance alone. This is a preliminary signal, not a definitive judgment of intent.

## 7. Optional — CSV row (for submission to your instructor)

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-100,2,3,3,2,23,13,12,1,1,0,0,2026-11-13
```
