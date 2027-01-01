# Curiosity Feedback

## Summary
You consistently explored the design consequences of geocoding rather than stopping at the first implementation suggestion. Your questions moved from placement and data modeling to room-number normalization, missing geographic context, caching, deployment, concurrency, failure behavior, and security. The strongest pattern was challenging operational assumptions, especially around API delay, unresolved results, shared caches, and the PostgreSQL role. The report does not show executed tests or terminal commands, so the next opportunity is to pair these design questions with direct runtime verification.

## Narrative feedback
You did well at asking questions that changed the design. For example, you challenged the retry policy with, “Won't it be better for the unresolved one to be left unresolved since it denotes the location that api endpoint does not have retrying it won't make any difference instead will cost us api call.” That exposes a real cost and correctness tradeoff, and it led to distinguishing confirmed no-results from temporary failures. You also asked, “What happens when two parser instances request the same uncached venue simultaneously?” which redirected attention from a single-process cache to leases and concurrent workers.

Your curiosity concentrated on architecture and failure handling: parser versus backend, worker versus microservice, JSON/SQLite/PostgreSQL, API downtime, deployment secrets, and duplicate requests. The report shows less direct questioning of the implementation through tests or observed outputs. What would make this stronger is to turn the highest-risk claims into small checks: run two identical lookups, force a timeout, inspect the cache status, and verify that the second lookup makes no HTTP request. Because the evidence appendix records inspections rather than executed commands, it is not possible to confirm those behaviors from this report.

## Curiosity rubric

### (i) Clarification / requests for detail — **2/3**
- **Evidence:** “What are the files I need to work on”
- **Depth justification:** This asks for concrete implementation scope and follows the design discussion into specific files, making it substantive rather than a bare request for definition.
- **Events observed:** 5

### (ii) Challenge / skepticism — **3/3**
- **Evidence:** “Won't it be better for the unresolved one to be left unresolved since it denotes the location that api endpoint does not have retrying it won't make any difference instead will cost us api call”
- **Depth justification:** You challenge the proposed retry behavior using a concrete cost and semantic argument, forcing a distinction between permanent no-results and temporary failures.
- **Supporting evidence:** You also asked about simultaneous parser instances and questioned why a restricted role was used instead of `postgres`.
- **Events observed:** 8

### (iii) Why / tradeoffs — **3/3**
- **Evidence:** “Why did we put geocoding inside the existing parser instead of creating another microservice?”
- **Depth justification:** This directly probes the architectural rationale and compares coupling, deployment, scaling, and operational complexity rather than asking only how to implement it.
- **Events observed:** 10

### (iv) Error-response behavior — **3/3**
- **Evidence:** After reporting the authentication error, you asked, “The problem was parser_geocoding it was postgres why do we have parser_geocoding instead of postgres?”
- **Depth justification:** You did not merely accept a credential correction; you asked why the role choice existed and engaged with the security design behind the fix.
- **Error episodes:** 3 (PROBED 3, ACCEPTED 0, LOOPED 0)

## Next steps — try this

1. **Verify the cache-hit claim with a controlled repeat.** After the first lookup, ask: “How can I prove the second identical lookup does not call the geocoder? Show me the exact log or mock assertion and the SQL row I should inspect.”
2. **Test the failure path instead of only discussing it.** For the API-down scenario, try: “Make the geocoder timeout for one event. Does the parser still submit every event in the batch? Add a test that proves the later events are not dropped.”
3. **Challenge candidate validation with a counterexample.** Since city/state validation was identified as incomplete, ask: “Give me two same-named U.S. venues in different states and show how the current code rejects the wrong result. What test would fail before the fix?”
4. **Probe the unresolved-cache policy with changed input.** Try: “If a venue is cached as unresolved, then a later scrape adds a street address, will the normalized key change and allow one new lookup? Demonstrate it with two keys.”

## AI Sycophancy — No effect on your scores, for your awareness

The AI used mild agreement such as “That is a valid design” after you proposed saving events without coordinates. This is approval, but the response also supplied concrete conditions and failure-handling requirements rather than relying only on praise.

There is no clear example in the report of the AI caving to an incorrect student challenge. The AI generally held a consistent position that unresolved events should be preserved, while only coordinate-complete events should appear on the map.

The AI correctly held its ground on an important distinction: “A worker is not automatically a microservice.” It also correctly distinguished direct API testing from cache testing: “A direct `Invoke-RestMethod` call tests the provider, but bypasses the application cache.” Those are useful examples of separating related but non-equivalent behaviors.

## Performativity (preliminary)

Your questions are generally specific and connected to actual design consequences: room numbers, missing cities, API cost, concurrent claims, database roles, deployment secrets, and unresolved statuses. Questions that reference a concrete behavior and change what you test next read as substantive; the next step is to make that verification visible through tests, logs, or reproduced outputs. This is a preliminary signal, not a definitive judgment of intent.

## Optional — CSV row (for submission to your instructor)

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-32 Geocode Scraped Event Venues and Normalize Location Data,2,3,3,3,5,8,10,3,3,0,0,2026-11-11
```
