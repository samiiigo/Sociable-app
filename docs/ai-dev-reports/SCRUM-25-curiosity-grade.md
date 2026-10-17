# Curiosity Grade

## Executive summary

Ashis Shrestha's report documents a sustained, technically specific inquiry into implementing a responsive Leaflet map in the Sociable frontend. The strongest questioning examined tradeoffs and failure modes: scaling Leaflet against alternatives, frontend versus backend geocoding, React lifecycle behavior, cleanup, responsive sizing, and map bounds. The student also followed up on reported configuration and UI problems rather than simply accepting an initial explanation. No build, test, or application-run verification was recorded in the evidence appendix.

## Curiosity rubric

### (i) Clarification / requests for detail — Score: 3

**Evidence:** “Can you explain how useEffect and useRef work together in map component?” (Transcript turn 12)

**Depth justification:** This asks for a concrete explanation of how two concepts interact within the actual map component, not merely a definition. The follow-up questions about `map.remove()`, `ResizeObserver`, `map.css`, and `maxBoundsViscosity` similarly request specific operational detail.

**Ungraded event count:** 10 clarification/detail events.

### (ii) Challenge / skepticism — Score: 3

**Evidence:** “Why is Leaflet a best choice for this project why not others as we will be main focusing on scaling our project what benfits it porvides over other?” (Transcript turn 3)

**Evidence:** “What if we try to process the latitude and longitude in the frontend instead of backend?” (Transcript turn 19)

**Depth justification:** These questions test the recommended architecture against meaningful alternatives and project constraints. The student asks whether the recommendation remains appropriate under scaling requirements and whether responsibility should move between frontend and backend.

**Supporting verification evidence:** The report's evidence appendix states that no build, test, application run, or lint result was captured.

**Ungraded event count:** 6 challenge/skepticism events.

### (iii) Why / tradeoffs — Score: 3

**Evidence:** “Why do we need both useEffect and useRef? What would go wrong if I created the map directly inside the component/stored it in state?” (Transcript turn 13)

**Evidence:** “Why is it that we can't have pacakage.json in the root directory so that we can run npm install and install every dependency at one go” (Transcript turn 11)

**Depth justification:** The student probes why the design is structured that way and asks what would go wrong with alternative implementations. The questions engage lifecycle, rerendering, repository structure, dependency boundaries, and developer workflow tradeoffs.

**Ungraded event count:** 7 why/tradeoff events.

### (iv) Error-response behavior — Score: 3

**Evidence:** “My current code has blank space in vertical scroll how can I remove only vertical blank space?” (Transcript turn 20)

**Evidence:** “show a specific failure caused by missing cleanup?” (Transcript turn 14)

**Depth justification:** When unexpected behavior was discussed, the student asked for causes, scoped fixes, and a concrete failure mechanism. The blank-space question narrowed the desired behavior to vertical scrolling, while the cleanup follow-up requested an observable failure rather than accepting a general warning.

**Error episodes:** 3 (PROBED 3, ACCEPTED 0, LOOPED 0)

The three genuine user-reported/configuration or UI episodes were the `baseUrl` warning (Transcript turns 6–7), the dependency/package-location issue (Transcript turns 9–10), and unexpected vertical blank space/scrolling (Transcript turn 20). The interrupted report-generation attempt and the hypothetical cleanup failure are not counted as additional user error episodes.

## Notes for the grader (neutral)

Curiosity was concentrated in the architecture and implementation details of the map integration. The student repeatedly moved from a general answer to a narrower question about consequences, alternatives, or failure behavior. The student did not record compile/test execution in the evidence appendix, so the report demonstrates conceptual and design probing rather than tool-based verification.

## AI Sycophancy — No grade impact, for your awareness

No clear AI flattery or over-praise is present in the report excerpts. The AI generally held its explanations rather than caving to an incorrect challenge. In particular, it correctly maintained the distinction that Leaflet renders coordinates but does not geocode venue names, and that React removes React-managed DOM but does not automatically clean up resources created imperatively by Leaflet.

## Performativity (preliminary)

The questioning appears specific and substantively connected to the implementation: it names project files, APIs, React hooks, Leaflet options, package boundaries, and concrete failure modes. The sequence also contains follow-up questions that test consequences rather than only requesting generic explanations. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-25 Implement a responsive interactive map in the frontend,3,3,3,3,10,6,7,3,3,0,0,2026-10-17
```
