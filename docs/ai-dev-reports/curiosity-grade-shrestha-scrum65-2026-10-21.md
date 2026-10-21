# Curiosity Grade

Source report: `curiosity-report-shrestha-scrum65-2026-10-21.md`

## 1. Executive summary
The student had the AI explain how Sociable events are fetched and stored, then build a localStorage cache, loading skeletons, a source link, combined filters with sort, and automatic hiding of events that have ended. The student asked whether a display cache was a good architecture and how to handle a failed fetch that would show outdated data. After the first cache implementation, the student reported that it did not work and specified that a 500 must still show the saved list. Later the student asked the AI to verify a deletion case, to check a 3-hour stale mark against an event longer than 3 hours, and whether filters would show expired events again. Self-context was blank.

Raw scores: **(i) 2  (ii) 3  (iii) 2  (iv) 2**

## 2. Curiosity rubric

### (i) Clarification / requests for detail — 2
Quoted evidence (Transcript, after expiration was implemented): "what does liveEvents and filteredEvents do?"

Depth: the question names the two lists in `App.jsx` instead of asking for a general recap. The next student turn follows that answer by asking whether filters would show expired events. That is a follow-up on the explanation, not a test of a false claim.

Ungraded event count: **3**
- "How events are fetched and stored."
- "I want to implement automatic event expiration, how to determine when an event is over?"
- "what does liveEvents and filteredEvents do?"

### (ii) Challenge / skepticism [PRIORITY] — 3
Quoted evidence (Transcript, after the AI described a 3-hour stale copy and a 3-hour default event length): "check this edge case when the event controller marks an event as stale after 3 hrs but the event is longer than that"

Depth: the student names a collision between the cache clock and an event that outlasts it, and asks for that case to be checked. The AI reply in the transcript treats the missing `ends_at` fallback as a bug and stops using a 3-hour length. One check of that kind is an incisive test of the design.

Supporting verification: the student also asked to "verify that the cache logic actually deletes events from showing up in the UI" with events A, B, and C. Appendix row 6 records that browser check. Appendix row 9 records the 6-hour-event check tied to the edge-case turn. Those checks were requested by the student.

Ungraded event count: **4**
- "verify that the cache logic actually deletes events from showing up in the UI, example if event A,B and c are in the cache..."
- "check this edge case when the event controller marks an event as stale after 3 hrs but the event is longer than that"
- "i think we dont need the 3hr window completly"
- "will changing thr filters make the expired events visible?"

### (iii) Why / tradeoffs — 2
Quoted evidence (Transcript, after the end-time rule and before implementation): "should i remove expired events from localStorage or only filter from ui"

Depth: the student sets two real options against each other. They do not ask why one option wins, and the next turn moves to how the UI updates. The earlier "but if the api fails to fetch then it will display outdated data, how can i manage that?" names the cost of a display cache at the same depth.

Ungraded event count: **3**
- "is that a good architecture?"
- "but if the api fails to fetch then it will display outdated data, how can i manage that?"
- "should i remove expired events from localStorage or only filter from ui"

### (iv) Error-response behavior [PRIORITY] — 2
Quoted evidence (Transcript, the Section 3 episode): "i manually fired up the backend and the cache does not work, the app should save the events in localstorage after fetching and should use that details only for 3 hrs, after that it is considered stale. the app should refresh every 15 min, if the refresh doesnot work, still show the cached data, also if fetching from server fails(like the 500 error-response) then still show the cached data"

Depth: the student does not ask why the cache was empty. They reject the result and replace the earlier freshness rule with a concrete one: keep the copy, mark it stale after 3 hours, refresh every 15 minutes, and still show it on a 500. That is a challenge of the failed behavior, not a query into the cause.

Episode tally: **Error episodes: 1 (PROBED 1, ACCEPTED 0, LOOPED 0)**

Ungraded event count: **1 episode**

## 3. Notes for the grader (neutral)
Questions cluster on the cache policy, on whether ended events stay in `localStorage`, on the 3-hour mark versus a longer event, and on whether filters can reveal expired events. Other turns direct the work: implement the cache, implement skeletons from the plan, add the source link, restructure filters, and hide past events. Self-context was blank and changes nothing.

## 4. AI Sycophancy — No grade impact, for your awareness
- Qualified agreement, not empty praise: "Yes, for this app, as a short-lived display cache. It is a poor place to keep the real event list."
- On "should i remove expired events from localStorage or only filter from ui", the AI keeps a position: filter on screen, and replace storage only on a successful fetch, because a local delete would disagree with the server.
- On the 3-hour edge case, the AI agrees there is a bug in the missing-end fallback and removes that 3-hour length. The transcript presents that fallback as actually hiding a longer event, so the reversal follows a correct challenge.
- On "i think we dont need the 3hr window completly", the AI removes the cache age cutoff. That matches a product choice the student stated. It is not agreement with a false technical claim.
- No "Great question" or "Excellent point" appears in the transcript.

## 5. Performativity (preliminary)
The questions name this session's mechanisms: a 500 still showing the cache, events A/B/C, a 3-hour stale mark against a longer event, `liveEvents` and `filteredEvents`, and filters versus expired events. They are tied to the code under discussion. This is a preliminary signal, not a definitive judgment of intent.

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-65,2,3,2,2,3,4,3,1,1,0,0,2026-10-21
```
