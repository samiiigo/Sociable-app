# Curiosity Grade — SCRUM-15

## Executive summary

Gavin O'Connor worked with the AI on browser-location privacy and map behavior. The student narrowed the assignment from nearby-events transmission to map-only location use, asked about coordinate precision and code placement, checked an edit, and challenged the AI's synthetic browser testing. During manual testing, the student identified that the location disappeared after navigating to Events and back, then chose an in-memory, cross-page design. The report records passing build and existing tests; the student's final manual assessment was “Everything looks good.”

## Curiosity rubric

**(i) Clarification / requests for detail — 2 (substantive); 4 events.** “So what we doing? Are we doing exact coordinates?” (Transcript student turn 2) asks the AI to resolve a consequential ambiguity about precision. “ok show me the provided code again and where to put it” (turn 4) requests concrete implementation placement. The best instance is substantive because it specifies the uncertain design choice, though it does not test its consequences.

**(ii) Challenge / skepticism — 3 (incisive); 3 events.** “I think youre testing it weird, let me test it” (turn 10) directly questions the verification method. The student's subsequent observation, “whenever you go to a different page like events, it doesnt persist when you go back to the map part” (turn 11), exposed a mismatch between the tested behavior and the behavior they wanted. The Evidence Appendix records the student's manual browser test after AI-led synthetic checks; those checks support the chronology but are not a separate score. This is incisive because the challenge led to a material change in location-state ownership.

**(iii) Why / tradeoffs — 2 (substantive); 2 events.** “Are we doing exact coordinates?” (turn 2) probes the precision choice, and “actually don't worry about the nearby events service” (turn 3) narrows the purpose for which any coordinate would be transmitted. These engage a real privacy/scope tradeoff, but the student did not ask for or develop a comparison of risks, accuracy, or alternatives in their own words.

**(iv) Error-response behavior — 3 (incisive); 1 episode.** “Ok everything up to leaving and returning to the map looks fine but whenever you go to a different page like events, it doesnt persist when you go back to the map part” (turn 11) reports a specific unexpected behavior after manual testing. The AI explained that route exit cleared state under the prior plan; the student answered “yes” (turn 12) to retaining location across app navigation. This is a consequential challenge to the prior behavior that redirected the design, rather than a cycle of unexamined fixes.

Error episodes: **1 (PROBED 1, ACCEPTED 0, LOOPED 0).** The navigation-persistence episode is PROBED: the student surfaced the mismatch and requested the alternative lifecycle. Section 3 of the source report also lists the student's objection to synthetic testing; that is counted under skepticism, not as a separate application error or failing-test episode.

Raw scores: **(i) 2  (ii) 3  (iii) 2  (iv) 3**. Event counts are descriptive only.

## Notes for the grader (neutral)

The most consequential questioning concerned verification and the behavior of location state across routes. The student gave direct scope and authorization decisions (“actually don't worry about the nearby events service”; “you can do this part since its just moving around stuff”), while the AI supplied most of the code and test procedure. The metadata contains no self-context; no expertise inference is made.

## AI Sycophancy — No grade impact, for your awareness

The AI's “Great—the map-only changes are ready to commit” (Transcript AI turn 15) is mild approval; it is not evidence about the student's understanding. When the student questioned synthetic testing, the AI yielded control—“Go ahead—I’ll leave the browser alone” (AI turn 10)—and the student's manual test found the navigation behavior. The AI initially explained the behavior as intentional under the prior requirements (“It’s intentional, not a bug,” AI turn 11), then correctly revised the design after the student confirmed the desired alternative. The report does not show the AI agreeing to a demonstrably incorrect technical claim.

## Performativity (preliminary)

The questions and objections refer to concrete choices and observed behavior: exact coordinates, where code belongs, the testing method, and route-return persistence. The record supports substantive engagement in those moments; it does not establish the student's intent or internal understanding. This is a preliminary signal, not a definitive judgment of intent.

## CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
fmu17,Gavin O'Connor,SCRUM-15-ensure-user-location-data-maintained,2,3,2,3,4,3,2,1,1,0,0,2026-11-16
```
