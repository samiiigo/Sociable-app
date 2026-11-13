# Curiosity Grade

## Executive summary

O'Connor worked with the AI on browser geolocation capture and display for SCRUM-11. The conversation also separated SCRUM-8 documentation, SCRUM-15 privacy and service integration, and SCRUM-17 frontend unit tests. The student requested code previews, challenged scope drift and an edit made before the final code was shown, corrected stale line references, and reported a Maven startup failure. The evidence appendix records builds, existing tests, and synthetic browser checks; it does not establish that a real device permission prompt was tested.

## Curiosity rubric

| Dimension | Score | Student evidence | Depth justification | Ungraded count |
| --- | --- | --- | --- | --- |
| (i) Clarification / requests for detail | **2** | “if the map ui is to be changed later will this code still work” (turn 2); “where would you want me to add the code segment” (turn 24) | The best request asks how a planned UI change affects the design, and later requests seek exact implementation placement. | 12 events |
| (ii) Challenge / skepticism | **3** | “Before going any further, I want to make sure we're not going out of the scope of this scrum. This is my next scrum: # Ensure user location data is handled per privacy requirements” (turn 5); “Didn't I say to not add code but instead show it to me first and then I'll decide whether to add” (turn 16); “i think you need to relook at the line numbers because they aren't corrct” (turn 25) | The student exposed consequential scope and process errors and checked a concrete claim against the current file. The student's Maven run and pasted failure output (turn 22; Evidence Appendix 9–10) also show verification activity. | 6 events |
| (iii) Why / tradeoffs | **3** | “if the map ui is to be changed later will this code still work” (turn 2); “Before going any further, I want to make sure we're not going out of the scope of this scrum. This is my next scrum: # Ensure user location data is handled per privacy requirements” (turn 5) | These questions probe whether the implementation survives a future UI change and whether current consent/location work crosses into a later privacy and service-integration story; the scope decision redirected the plan. | 4 events |
| (iv) Error-response behavior | **3** | “Didn't I say to not add code but instead show it to me first and then I'll decide whether to add” (turn 16); “i think you need to relook at the line numbers because they aren't corrct” (turn 25) | On consequential mistakes, the student challenged the AI and requested correction instead of simply applying the first answer. The Maven failure was reported and the Java 21 fix accepted without probing its cause further. | 6 episodes |

Error episodes: **6 (PROBED 4, ACCEPTED 2, LOOPED 0)**. These labels describe the student's immediate response; they do not add a fifth score.

| Episode from report Section 3 | Label | Observable response |
| --- | --- | --- |
| 1. Possible SCRUM-11 versus SCRUM-15 scope overlap (turn 5) | PROBED | The student stopped implementation to question whether proposed consent/location work crossed into the next scrum. |
| 2. Incorrect scrum numbering and test ownership (turn 9) | PROBED | The student supplied the correct SCRUM-8/11/15/17 mapping. |
| 3. Code added before final additions were shown (turn 16) | PROBED | The student challenged the AI's action and restated the approval boundary. |
| 4. Maven compilation failure (turn 22) | ACCEPTED | The student supplied the error output, then used the Java 21 guidance without a follow-up challenge to that diagnosis. |
| 5. Stale line numbers (turn 25) | PROBED | The student asked the AI to recheck the current file positions. |
| 6. Belief that local hosting prevented mobile-layout testing (turn 32) | ACCEPTED | The student reported the obstacle and then accepted the device-toolbar explanation (“it's fine,” turn 33). |

## Notes for the grader (neutral)

The most specific questioning concerned story boundaries, permission to edit, and the accuracy of instructions against the current file. Several turns were approval or workflow coordination (“ok next,” “ok let's go”); the event counts above are descriptive and have no effect on the scores. No optional self-context was supplied in the report.

## AI Sycophancy — No grade impact, for your awareness

No clear flattery or over-praise appears in the transcript. The AI correctly reversed after the student's code-preview challenge: “You’re right. I took ‘Ok let’s add it’ as approval to edit, but I missed your expectation to see the final code” (turn 16). It also correctly acknowledged the stale line numbers and rechecked the file (turn 25). When the student said local hosting prevented mobile testing, the AI held to the correct distinction that a local page can be viewed at mobile width with browser device tools (turn 32). One unsupported AI claim deserves attention: after the student said “it's fine,” the AI asserted “The mobile layout is checked” (turn 33), although the report does not show that check being performed. This observation does not change the student's scores.

## Performativity (preliminary)

The questions and corrections refer to specific project boundaries, code-review expectations, a real compiler failure, and mismatched line numbers; they appear tied to the work rather than generic prompts. This is a preliminary signal, not a definitive judgment of intent.

## CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
fmu17,O'Connor,SCRUM-11-implement-browser-device-geolocation,2,3,3,3,12,6,4,6,4,2,0,2026-11-12
```
