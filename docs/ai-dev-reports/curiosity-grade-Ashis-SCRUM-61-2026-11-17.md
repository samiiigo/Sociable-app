# Curiosity Feedback

## Summary

You showed strong, specific verification behavior around the system's map and geocoding paths. Your best questions asked for evidence from actual files and runtime results, not merely a proposed fix. The strongest pattern was that you repeatedly followed failures across the parser, cache, backend, frontend, and navigation behavior. You also asked for implementation details and limits such as cluster membership, pagination, mobile panel state, popup stability, cache keys, and tile loading. Some moments remained informational or close to approval, especially final confirmations and the implementation-status report.

## Narrative feedback

You did well to challenge the assumption that a configured geocoding key was the same as a successful coordinate lookup. You asked, "Industry San Marcos events are still missing coordinates even though the API key is configured. Can you investigate the actual result instead of assuming the key is broken?" That redirected the investigation toward the venue JSON, cache, and provider result and produced a more consequential conclusion. You also followed the data boundary carefully when you asked, "How will the frontend know which events belong to it?" This engaged the distinction between an aggregate cluster and an event member, rather than accepting a count as sufficient.

Your questions concentrated in implementation and error diagnosis. You often paired a symptom with a stage-specific question: parser versus database versus frontend, cache versus API, or venue versus city. The later mobile, flicker, and lag questions also tied each concern to a concrete mechanism, such as retained tab state, unchanged-marker reuse, request cancellation, viewport cache keys, and tile reuse.

What would make this stronger is asking for an exact verification step immediately after a fix or optimization. The report records cache and tile changes, but it does not record a test or browser measurement showing that they removed repeated requests or lag. Ask for a measurable before-and-after check for the next implementation.

## Curiosity rubric

**(i) 3 (ii) 3 (iii) 3 (iv) 3**

**Curiosity events: `(i) 8 events · (ii) 11 · (iii) 8 · (iv) 12 episodes`**

### (i) Clarification / requests for detail — 3

**Score justification:** Your best clarification asks for a trace of actual code and exact mechanisms, rather than a general overview. They narrow the evidence needed for a decision.

**Quoted evidence:** "Can you point to the actual files and functions? How do you know this is the path used by the map?" — Transcript student turn after "I need to connect event pins".

**Additional quoted evidence:** "Show me which conditions in the code accept or reject a result" — Transcript student turn after "What happens if the geocoding API returns".

**Later quoted evidence:** "How can i make the ui for the map panel user friendly in the smaller screen, retain the panael setting when tabs are changed and also fix flickering event display in map problem in the map" — Transcript turn after the curiosity-report invocation.

One incisive clarifying request earns a 3. This dimension is not capped by event count.

### (ii) Challenge / skepticism — 3

**Score justification:** You tested the AI's assumptions and redirected work by demanding actual evidence and identifying missing correctness information.

**Quoted evidence:** "Industry San Marcos events are still missing coordinates even though the API key is configured. Can you investigate the actual result instead of assuming the key is broken?" — Transcript student turn after "Show me which conditions".

**Additional quoted evidence:** "A cluster contains a position and an event count. How will the frontend know which events belong to it?" — Transcript student turn after "Provide me skeleton code".

**Later quoted evidence:** "why is the map feels lagging how can i fix it" — Transcript student turn after the mobile-panel and flicker discussion.

This challenge forced a distinction between cluster count and cluster membership and specifically resisted attributing missing coordinates to the key before checking the result. The lag question redirects the investigation to competing request, React, marker, and tile costs.

### (iii) Why / tradeoffs — 3

**Score justification:** Several questions tested consequences and tradeoffs in the implementation, including city ambiguity and cache behavior.

**Quoted evidence:** "What if the supplied city is San Marcos, but the known building is in Round Rock?" — Transcript student turn after "Since we are only concern".

**Additional quoted evidence:** "Does the rate limiter wait or skip the remaining locations?" — Transcript student turn after "How do the geocoding timeout".

**Later quoted evidence:** "retain the panael setting when tabs are changed" — Transcript student turn after "How can i make the ui".

These questions engage why one source should override another and how timing, state ownership, and privacy boundaries affect later work.

### (iv) Error-response behavior — 3

**Episode tally:** `Error episodes: 12 (PROBED 10, ACCEPTED 2, LOOPED 0)`

The counted episodes are:
1. Missing coordinates despite the API key.
2. Cluster membership not exposed by the cluster endpoint.
3. Scraped events that have no usable coordinates.
4. The Industry San Marcos geocoding result.
5. Docker not passing geocoding timeout/budget variables.
6. A re-scrape that could overwrite existing coordinates with null.
7. The 20-record API default and possible silently ignored pages.
8. Flickering or popup instability in the map.
9. The map pager/main pagination controls occupying excess space.
10. Loopback API/browser verification being blocked.
11. Map navigation lag from repeated requests and rendering work.
12. Small-screen state/layout and popup stability concerns.

The report's "view map is working" statement and the later cluster-cache/tile-optimization status are not additional error episodes. They report a result or implementation status rather than a fresh unexpected behavior.

**Score justification:** In the genuine error episodes, you mostly asked for the cause or boundary of the behavior rather than accepting the first fix. The strongest response was your demand to inspect the actual Industry result and cache state. The loopback restriction and one working-implementation confirmation were less probing and account for the accepted responses.

**Quoted evidence:** "It is currently working without those changes and the view map is working" — Transcript student turn after "How do i fix the flickering problem".

This statement describes a working result and closes one proposed flicker fix as unnecessary. It is an accepted/closing response rather than a new query, while the probing episodes support a 3 despite no executed test or runtime verification being recorded for the later cache and tile changes.

## Next steps — try this

- **When a coordinate is missing:** try, "Before this event is sent to the backend, show me the venue, city, cache key, cache status, and final latitude/longitude. If it is unresolved, does that differ from the previous database value?"
- **After identifying a backend bug:** try, "What exact API or SQL check proves this fix? Give me one read-only database query and one test assertion."
- **When a cluster is involved:** try, "Which event IDs belong to this cluster, and what request retrieves the next page of them?"
- **When pagination appears complete:** try, "What metadata proves the first and last pages arrived, and how would this behave if a row is inserted between requests?"
- **When cache or tile optimization is added:** try, "Give me one before-and-after Network or Performance measurement proving repeated cluster requests and tile work dropped. Which single number should I compare?"
- **After a mobile layout change:** try, "Which 320px viewport interactions can break the map, and what exact test should verify panel state survives a route change?"

## AI Sycophancy — No effect on your scores, for your awareness

No explicit AI flattery or praise appears in the transcript.

The AI did not appear to cave to a clearly incorrect student challenge. In the Industry case, it held the distinction that configured credentials do not prove resolution and corrected the work toward venue JSON, cache state, and provider output. In the final flicker discussion, the AI's statement "No changes are needed" was consistent with your direct report that the map was already working.

The AI's final response to the cluster-cache and tile-loading status said the changes should reduce repeat work, but this was conditional: it advised cache keys, TTL, stale-while-refresh behavior, request aborts, and verification. That is appropriately cautious rather than presenting the optimization as proven.

## Performativity (preliminary)

Your questions read as substantive rather than for-show: they reference specific components, values, endpoints, cache states, failure boundaries, 320px layouts, and navigation costs. The strongest moments change what the AI should investigate, especially the Industry result, cluster membership, and lag causes.

*"This is a preliminary signal, not a definitive judgment of intent."*

## Optional — CSV row (for submission to your instructor)

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-61 Connect the map GET endpoint and verify latitude/longitude conversion,3,3,3,3,8,11,8,12,10,2,0,2026-11-17
```
