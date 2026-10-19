# Curiosity Grade

Source report: `curiosity-report-shrestha-scrum64-2026-10-17.md`

## 1. Executive summary
The student had the AI connect `eventService.js` to the Spring `EventController`, then asked for camelCase API fields to be mapped to the UI's snake_case names. Across the session the student pasted a competing client (absolute URL plus `REACT_APP_API_URL`), then steered the work toward an Azure deploy on `sociable.live` / `app.sociable.live`. Later turns ask what the Vite proxy is, whether every `/api` path is proxied, whether `parseAttendees` is needed, and whether normalization is needed. Section 3 records no student-reported error. Self-context was blank.

Raw scores: **(i) 2  (ii) 2  (iii) 2  (iv) N/A**

## 2. Curiosity rubric

### (i) Clarification / requests for detail — 2
Quoted evidence (Transcript, after the general proxy definition): "so wahat is the proxy here"

Depth: the student first asked "what is a proxy", then asked again scoped to this project. That follow-up engages the answer just given and asks which object in this repo is the proxy. It does not test a claim.

Ungraded event count: **3**
- "does vite connect to all /api requests to Spring Boot backend running on localhost:8080?"
- "what is a proxy"
- "so wahat is the proxy here"

### (ii) Challenge / skepticism [PRIORITY] — 2
Quoted evidence (Transcript, immediately after the first client implementation): "isnt this better?" followed by a full alternative using `process.env.REACT_APP_API_URL` and `http://localhost:8080/api/events`.

Depth: the student did not accept the relative-URL client. They supplied a concrete replacement and asked if it was better. They did not isolate a false claim or check the correction (for example, that `REACT_APP_` is undefined under Vite). Later "do i need to normalize the data?" questions whether the mapping step is necessary; that is the same kind of pushback, still without a test of the answer.

Supporting verification: Section 4 shows `curl`, a browser pass, and a `normalizeEvent` check. Those were assistant tool runs in the session. The transcript does not show the student requesting or reporting that check, so it is not treated as student verification.

Ungraded event count: **3**
- "isnt this better?" plus the pasted client
- "attendees is just a list of people who rsvpd, we dont need to parseAttendees"
- "do i need to normalize the data?"

### (iii) Why / tradeoffs — 2
Quoted evidence (Transcript, after the Azure / `app.sociable.live` recommendation): "is it good if i do landing page on sociable.live and the app on app.sociable.live"

Depth: the student proposed a real hostname split and asked for an evaluation, after first constraining the problem to cloud deploy and then to Azure. The question does not ask why one layout is required or compare failure modes (cookies, CORS, TLS). It is a follow-up on the deployment answer, not a specific why-question.

Ungraded event count: **4**
- "i will bw deploying this on cloud, so whats the move"
- "we are going to use azure maybe, and then trying to do the app on app.sociable.live"
- "is it good if i do landing page on sociable.live and the app on app.sociable.live"
- "looking at the current setup, how should i go on ?"

### (iv) Error-response behavior [PRIORITY] — N/A — no error episodes (no opportunity to observe)
Section 3 is "None observed." The transcript has no student report of a compile error, failing test, bug, or behavior that did not match expectation.

Episode tally: **Error episodes: 0 (PROBED 0, ACCEPTED 0, LOOPED 0)**

Ungraded event count: **0 episodes**

## 3. Notes for the grader (neutral)
Curiosity in this report sits in two stretches: an early design challenge of the API client, then a run of deployment questions (cloud, Azure, apex vs `app.`), then short questions about the proxy and about whether parsing and normalization are required. Implementation turns ("Update eventService…", "Fix the normalization function for all fields") are directions to change the code. Self-context was blank and changes nothing.

## 4. AI Sycophancy — No grade impact, for your awareness
- Mild affirmation, not a false concession: "Yes — that's a solid, common setup." The landing-page / `app.` split the student proposed is a reasonable layout; the reply agrees and lists cookie and CORS limits.
- Mild praise: "You're in a good spot: **UI shell + Event API exist; you just wired them.**"
- The AI held a technical correction on the first challenge. After "isnt this better?" with `process.env.REACT_APP_API_URL`, the reply begins "Not quite" and states that this app is Vite, so `REACT_APP_` is not exposed.
- On "we dont need to parseAttendees", the AI removed the parser as asked and still said the Spring field is a JSON string, so the Going list would be empty until the API returns an array. That is compliance with an instruction plus a remaining constraint, not agreement that the wire format was already a list.
- No "Great question" / "Excellent point" flattery was in the transcript.

## 5. Performativity (preliminary)
The questions name this repo's pieces: a pasted `REACT_APP` client, `app.sociable.live`, `parseAttendees`, and whether normalization is required. They are tied to the work in the session. This is a preliminary signal, not a definitive judgment of intent.

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,Connect frontend to Event API,2,2,2,NA,3,3,4,0,0,0,0,2026-10-17
```
