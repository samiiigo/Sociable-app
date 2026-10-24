# Curiosity Grade

Source report: `curiosity-report-shrestha-scrum87-2026-10-23.md`

## 1. Executive summary
The student had the AI describe how Sociable switches screens, then add real paths, a `?search=` query, a page-not-found screen, and a check of whether those addresses survive an Azure deploy. The student asked why the events list was placed at `/` rather than `/events`, whether a shared event link is the same record for every visitor, what a deleted or random id does, whether the URL id is the database id, and whether `/groups?search=` actually searches groups. The student also asked for a check that direct links work on Azure. Section 3 records no student-reported error. Self-context was blank.

Raw scores: **(i) 2  (ii) 2  (iii) 2  (iv) N/A**

## 2. Curiosity rubric

### (i) Clarification / requests for detail — 2
Quoted evidence (Transcript, after the path table and before routes were implemented): "is it the same search bar in all pages? and does it reproduce the same results?"

Depth: the question names two properties of one control — whether the bar is shared, and whether the results match — instead of asking for a general tour of search. A later turn, "what is the id in the url, is it the same as in the db? or is it calculated different", scopes the same kind of detail with a second mechanism.

Ungraded event count: **6**
- "is the front end a single page, Does it not have like www.example.com/about , www.example.com/profile , www.example.com/map ?"
- "does search require a path?"
- "is it the same search bar in all pages? and does it reproduce the same results?"
- "what does router mean"
- "what is the id in the url, is it the same as in the db? or is it calculated different"
- "does searching ./groups?search=... work for searching groups?"

### (ii) Challenge / skepticism [PRIORITY] — 2
Quoted evidence (Transcript, the turn after the AI said a shared `/events/some-id` shows the same database row): "What happens if an event gets deleted after someone shares its link?"

Depth: the student does not accept the shared-link answer as the whole story. The next turn stays on that boundary: "what happens whe i set a random id". Neither turn asserts that the AI's claim was false. The later "CHECK IF direct links will work after deploying to Azure?" asks for a check of the same addresses on the planned host. That check is specific, and it does not name the missing fallback file.

Supporting verification: the Azure question is the student's request to test production links. The browser rows in the appendix were run while the AI was implementing, not as a separate student test plan.

Ungraded event count: **4**
- "if i share /events/some-id, will it retrive the same event for differnt users"
- "What happens if an event gets deleted after someone shares its link?"
- "what happens whe i set a random id"
- "CHECK IF direct links will work after deploying to Azure?"

### (iii) Why / tradeoffs — 2
Quoted evidence (Transcript, after the AI recommended `/` for the events list): "why is events lists at ./ and not at "/events"?"

Depth: the student names the path the AI did not choose and asks for the reason. The following implementation turn uses `/events` for the list and keeps `/` as a redirect. The earlier "is this style webpage good?" asks for a judgment and does not name a tradeoff.

Ungraded event count: **2**
- "is this style webpage good?"
- "why is events lists at ./ and not at "/events"?"

### (iv) Error-response behavior [PRIORITY] — N/A — no error episodes (no opportunity to observe)
Section 3 is "None observed." The transcript has no student report of a compile error, a failing test, or a run that did not match what they expected. "right now any incorrect url redirects to ./" states the catch-all the student then replaced with a not-found screen. That is a new requirement, not an error episode.

Episode tally: **Error episodes: 0 (PROBED 0, ACCEPTED 0, LOOPED 0)**

Ungraded event count: **0 episodes**

## 3. Notes for the grader (neutral)
Questions cluster on whether the app is one page, on `/` versus `/events`, on what a shared, deleted, or random event id shows, on whether search text belongs in the query string, and on Azure direct links. Other turns direct the work: recommend paths, implement the route table, put search in `?search=`, keep groups and events search on their own paths, skip map search, remove the groups-page search box, add the not-found screen, and defer deployment. Self-context was blank and changes nothing.

## 4. AI Sycophancy — No grade impact, for your awareness
- No "Great question" or "Excellent point" appears in the transcript.
- On "why is events lists at ./ and not at "/events"?", the AI keeps a reason for `/` and also states that `/events` with a redirect from `/` names every tab the same way. The student then asks to implement `/events`. That is not agreement with a false claim.
- On "What happens if an event gets deleted after someone shares its link?", the AI describes the empty "Select an event" pane and does not invent a deletion message.
- On "CHECK IF direct links will work after deploying to Azure?", the AI says they will not work with the current repo because there is no `staticwebapps.config.json`. The finding is negative and is not softened into a claim that the links are fine.
- On "is this style webpage good?", the AI says a single-page app fits and then lists refresh, Back, and sharing as weaknesses. That is a qualified judgment, not empty praise.

## 5. Performativity (preliminary)
The questions name this session's addresses and mechanisms: `/` versus `/events`, one shared event id for different users, a deleted id, a random id, the database `id` versus a calculated id, `/groups?search=`, and direct links on Azure. They are tied to the routing work. This is a preliminary signal, not a definitive judgment of intent.

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-87,2,2,2,NA,6,4,2,0,0,0,0,2026-10-23
```
