# Curiosity Grade

## 1. Executive summary
The student used this session to inventory the repo's tests, map a home-page user story onto missing unit tests, and then have those tests written. There are 22 student messages in the work. Curiosity shows up in a few specific places: whether the router belongs outside `App`, whether the new tests check real behavior or mocked values, and whether five event-detail cases were already covered. The student also reported one failing test (`useRoutes()` outside a Router) and pointed the AI at how the app initializes the router. Most other turns assign the next test to write. Self-context was left blank; that changes nothing in the scores below.

Scores: (i) 2  (ii) 3  (iii) 3  (iv) 3

## 2. Curiosity rubric

### (i) Clarification / requests for detail — 2
Ungraded event count: 2

Quoted evidence (student turn 8, after the API tests described an empty list as a successful `[]`):

> what happens if the API returns an empty list?

Quoted evidence (student turn 15, after the review of missing cases):

> so what tests are missing?

Depth: both ask for a tighter account of an answer just given. The first scopes one edge (an empty API list) instead of a general "explain the API." The second asks the prior gap review to be turned into the actual missing tests. Neither tests a claim or weighs a tradeoff, so this stays at substantive rather than incisive.

### (ii) Challenge / skepticism — 3
Ungraded event count: 3

Quoted evidence (student turn 5, after the AI described keeping `BrowserRouter` outside `App` and wrapping tests the same way):

> was it a bad idea to mount the router outside App?

Quoted evidence (student turn 13, after the navigation and display tests were reported as passing):

> do these tests verifying actual user behavior, or are they just testing mocked values

Quoted evidence (student turn 18, after the AI said those detail cases were missing):

> isnt tests for Event details already setup?
>
> An event with no description shows No description yet.
> An event with no attendees shows Be the first to RSVP.
> A count higher than the names returned shows +N more.
> Opening /events/some-id when that id is not in the list shows Select an event. On a phone the list stays hidden.
> Selecting an event that then ends returns the URL to /events.

Depth: each one pushes on a claim instead of accepting it. The router question challenges the design the fix depended on. The mock question challenges whether the passing tests actually exercise user behavior. The third quotes five cases and asks the AI to check them against tests that already existed. One question at that depth is enough for a 3.

Supporting evidence, not a separate score: the student later asked to "test if deleted events are removed from localStorage and the UI after a refresh" (turn 10) and to "Run all frontend tests and check for any failures" (turn 21). The evidence appendix shows that full run completed with 6 files and 53 tests passed. Those commands were run in the session at the student's request.

### (iii) Why / tradeoffs — 3
Ungraded event count: 2

Quoted evidence (student turn 5):

> was it a bad idea to mount the router outside App?

Quoted evidence (student turn 6, after the AI said that placement was sound and that putting `BrowserRouter` inside `App` would lock tests to browser history):

> so what would be better if i mount routes in app?

Depth: the follow-up names a concrete alternative (mount the routes in `App`) and asks how that choice compares. That is a real tradeoff — tests that can render `App` with no wrapper, versus tests tied to `window` history — not a bare "why?"

### (iv) Error-response behavior — 3
Ungraded event count: 1 episode

Quoted evidence (student turn 4):

> the tests donot pass for @app/src/tests/App.events.test.jsx  because Error: useRoutes() may be used only in the context of a <Router> component.
>
> check how the app initializes react router and fix the test setup

The same episode continues after the fix, in turn 5:

> was it a bad idea to mount the router outside App?

Depth: the reporting turn does not stop at "fix the test." It points at router initialization as the thing to inspect. After the wrapper was added, the student questioned whether the structure that made the wrapper necessary was a bad idea, then asked what the in-app alternative would change. That is a probe of the failure, not only an acceptance of the first patch.

Error episodes: 1 (PROBED 1, ACCEPTED 0, LOOPED 0)

## 3. Notes for the grader (neutral)
Questioning is concentrated in two stretches: the router placement after the failing test (turns 4–6), and the later check on what the tests really prove (turns 13, 15, and 18). Around those stretches, the student assigns the next slice of work in sequence — API tests, cache, display, navigation, search, first load, detail cases, refresh — and accepts the written tests once they are reported as passing. The acceptance-criteria review at the end is a requested summary, not a new challenge.

## 4. AI Sycophancy — No grade impact, for your awareness
No flattery of the "Great question" kind appears in the AI turns.

The AI did not cave to an incorrect challenge. When the student asked whether mounting the router outside `App` was a bad idea, the AI kept the position that the split was sound and spelled out the cost of moving `BrowserRouter` into `App`. When the student asked whether the five detail cases were already tested, the AI checked the file and said they were not, and distinguished the existing **Select an event** test (no id in the URL) from `/events/some-id` when the id is missing. That claim matched the transcript of the tests.

## 5. Performativity (preliminary)
The questions name a specific design (router outside `App`), a specific doubt (behavior versus mocks), and five named detail cases. They are tied to the tests just discussed. They do not read as a string of generic prompts. This is a preliminary signal, not a definitive judgment of intent.

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-66,2,3,3,3,2,3,2,1,1,0,0,2026-10-26
```
