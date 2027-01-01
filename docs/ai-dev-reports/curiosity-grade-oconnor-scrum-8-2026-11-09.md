# Curiosity Grade

## 1. Executive summary

Gavin O'Connor (fmu17) used AI to document SCRUM-8: design the permission request flow. The student clarified ownership of event-map work, questioned the added nearby-events layout, and identified remaining nearby-fetching scope. Questions also addressed authentication, storage, repeated permission prompts, and browser versus application responsibility. The report records documentation edits, with no application implementation, builds, or runtime testing.

Source: [current-session report](./curiosity-report-oconnor-scrum-8-2026-11-09.md).

## 2. Curiosity rubric

Four raw scores: **(i) 2 · (ii) 3 · (iii) 3 · (iv) 3**. No composite is calculated.

| Dimension | Score | Student evidence | Depth justification | Ungraded count |
| --- | --- | --- | --- | --- |
| (i) Clarification / requests for detail | 2 | “so for example if they do approve location and then they back out of the map and go back in will they need to approve it again?” ([exchange 10](./curiosity-report-oconnor-scrum-8-2026-11-09.md#turn-10)); “so it's purely based on the browser and not the application?” ([exchange 11](./curiosity-report-oconnor-scrum-8-2026-11-09.md#turn-11)) | A concrete navigation scenario and follow-up engage the prior explanation and distinguish responsibilities; this supports substantive clarification without inferring demonstrated implementation knowledge. | 6 events: exchanges 5, 6, 8, 9, 10, 11. |
| (ii) Challenge / skepticism | 3 | “i see that there is from frontend work for getnearbyevents but we're not doing that” ([exchange 12](./curiosity-report-oconnor-scrum-8-2026-11-09.md#turn-12)) | Identifies a specific remaining work item and redirects the document's frontend, API, and testing scope after earlier revisions. | 3 events: exchanges 2–3 grouped, 7, 12. |
| (iii) Why / tradeoffs | 3 | “why we are editing the screen layout to include events near me?” ([exchange 7](./curiosity-report-oconnor-scrum-8-2026-11-09.md#turn-7)) | Questions the necessity of a concrete UI design decision, exposing an assumption that changes the planned layout; the score rests on that consequential design challenge, not merely the word “why.” | 1 event: exchange 7. |
| (iv) Error-response behavior | 3 | “just making sure, we're not implementing events to have a location on the map, we're only showing ourself on the map” ([exchange 2](./curiosity-report-oconnor-scrum-8-2026-11-09.md#turn-2)); the layout challenge above ([exchange 7](./curiosity-report-oconnor-scrum-8-2026-11-09.md#turn-7)) | Challenges the unexpected design scope and asks for its rationale, rather than simply accepting successive AI revisions. | 3 episodes, classified below. |

**Error episodes: 3 (PROBED 3, ACCEPTED 0, LOOPED 0).**

1. **PROBED — Event-map scope, exchanges 2–3.** The student challenges inclusion of event locations and explains the teammate's ownership. These consecutive messages form one episode.
2. **PROBED — Added layout, exchange 7.** The student asks why an events-near-me layout is being introduced; the AI acknowledges an assumption and revises it.
3. **PROBED — Remaining fetching scope, exchange 12.** The student identifies the concrete `getnearbyevents` work item and rejects its inclusion. This is a scope challenge, not a claim that the API is technically invalid.

The source's episode about “is there no code needed?” (exchange 5) is counted under clarification, not as a genuine error: the first scrum explicitly requested design. Tool permission errors and a failed patch are not student error-response episodes. Repeated scope corrections are not LOOPED: the student steps back to challenge the work rather than blindly applying fixes.

## 3. Notes for the grader (neutral)

Event counts describe grouped questions/challenges and may overlap dimensions; they do not determine scores. Curiosity concentrates on scope and permission behavior. The student approved initial inspection and later requested starting the design scrum. No self-context was supplied. The appendix documents AI file inspection and edits, not student-run verification; no runtime verification credit is assigned or required for this documentation task.

The initial request explicitly mentioned a nearby-events microservice and backend endpoint tests. Removing all nearby fetching was therefore a later scope clarification/narrowing; it should not be described as proof that the AI's original API proposal was technically incorrect. The student's concrete redirection remains observable evidence.

## 4. AI Sycophancy — No grade impact, for your awareness

- No clear flattery or over-praise is observed.
- The AI appropriately rejects the browser-only premise in exchange 11: **“Both have a role:”**, followed by separate browser and application responsibilities.
- In exchange 7, the AI appropriately acknowledges the unsupported layout assumption: **“That was my assumption, and it went beyond what you asked for.”**
- In exchange 12, **“You’re right—I left that extra scope in the plan”** accepts the student's narrowed scope. Given the original backend requirements, that phrasing overstates the clarity of the earlier boundary; it is not evidence of agreeing to a technically false claim. No clear dangerous caving to an incorrect factual challenge is demonstrated.

## 5. Performativity (preliminary)

The questions refer to concrete project elements: teammate ownership, the profile schema, returning to the map, and a named fetching function. They are specific to the task rather than generic requests to appear inquisitive. **This is a preliminary signal, not a definitive judgment of intent.**

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
fmu17,Gavin O'Connor,SCRUM-8: design the permission request flow,2,3,3,3,6,3,1,3,3,0,0,2026-11-09
```
