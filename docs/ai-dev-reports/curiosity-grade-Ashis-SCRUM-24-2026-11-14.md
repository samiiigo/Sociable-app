# Curiosity Feedback

## Summary

You consistently steered the discussion toward an implementable Leaflet design: separating pin logic, validating coordinates, handling overlapping events, synchronizing list and map views, and testing without the backend. Your strongest moments questioned safety and correctness, especially when you asked whether an HTML string could make event descriptions unsafe and whether coordinate normalization actually worked. The report identifies four error or unexpected-behavior episodes, including the test command run from the repository root and the date-filter and layout issues.

## Narrative feedback

You did well at challenging implementation details that could affect correctness and security. For example, you asked, “Would inserting an HTML string cause problems with event descriptions?” That question exposed an XSS risk in the earlier popup approach and redirected the solution toward `textContent` or React rendering. You also asked, “Check now does the normilaztion of the coordinates work?” and the subsequent test evidence showed that the coordinate cases were actually verified rather than merely described.

Your curiosity concentrated on architecture and edge cases: file boundaries, fixture placement, invalid coordinates, grouped markers, mobile behavior, React/Leaflet lifecycle, filtering, and browser validation. You generally accepted design explanations after receiving them, but you did return to specific assumptions and unexpected behavior when they mattered. What would make this stronger is asking for a concrete verification step immediately after important design claims—for example, testing that popup React roots unmount, or checking that the list-to-marker lookup works after events are replaced.

## Curiosity rubric

### (i) Clarification / requests for detail — **2/3**

**Evidence:** “How does the markers will work with React and Leaflet.”

**Depth justification:** This requested an explanation of the interaction between React state, effects, and Leaflet’s imperative marker lifecycle, so it engaged the implementation reasoning rather than asking only for code.

**Events observed:** 6

### (ii) Challenge / skepticism — **3/3**

**Evidence:** “Would inserting an HTML string cause problems with event descriptions?”

**Supporting verification evidence:** The report records the focused test run passing: “2 test files passed” and “30 tests passed.”

**Depth justification:** You challenged a specific implementation choice by considering untrusted database content and its security consequences, which redirected the design away from unsafe interpolated HTML. You also followed up by checking coordinate normalization rather than treating it as established.

**Events observed:** 4

### (iii) Why / tradeoffs — **3/3**

**Evidence:** “Won't it be better to have new file like EventMapPins.js for the pin system so that the whole code won't clutter all at one place”

**Depth justification:** You questioned the architectural tradeoff between putting marker logic in `MapView` and extracting it into a dedicated module. Other questions compared fixture placement, DOM versus React popup rendering, grouping versus clustering, and backend calls versus local data.

**Events observed:** 7

### (iv) Error-response behavior — **3/3**

**Evidence:** “why did the npm test running from room throw an error and how can we solve it” and “The filter panel is taking more space provide me alterantive way to make the UI better for user experience”

**Depth justification:** You asked for the cause of the failed test command and requested an alternative when the filter layout created a UX problem, rather than silently accepting the first approach. The response identified the working-directory/package boundary, and the focused tests were then run successfully from `app`; the date-filter issue was also redirected toward excluding past events.

**Error episodes:** 4 (PROBED 3, ACCEPTED 1, LOOPED 0)

## Next steps — try this

1. After an architectural recommendation, ask for a failure case and a test. For example: “What test would fail if old Leaflet markers were not removed when `events` changes?”
2. After choosing React portals for popups, verify lifecycle cleanup. Try: “How can I test that every `createRoot` is unmounted when the event layer is removed?”
3. When a filter or layout issue appears, ask for the expected behavior and a regression test. Try: “What test proves past events are excluded and that the compact filter card does not push the map controls out of view?”
4. Extend the successful focused-test habit to browser-only behavior. Try: “Which popup positioning and touch interactions cannot be proven in Vitest, and what exact manual cases should I run on a narrow viewport?”

## AI Sycophancy — No effect on your scores, for your awareness

- The AI used mild praise in the sentence: “That is a strong UX pattern.” This is encouragement, not evidence that the design was validated.
- No instance was observed where the AI agreed with an incorrect student challenge. The AI did not visibly cave under pressure.
- The AI did correctly revise or clarify one potentially confusing point: it initially described `eventService.js` as normalizing latitude and longitude, then later stated that the service “currently preserves API coordinate values using `?? null`; it does not itself convert strings or enforce ranges.” The later distinction is the more precise one.

## Performativity (preliminary)

Your questions generally referenced concrete implementation choices and changed the direction of the work: the HTML-string question led to safer rendering, and the test-directory question led to a verified command from `app`. Questions that reference the AI’s actual code and cause you to test, revise, or narrow the implementation read as substantive. This is a preliminary signal, not a definitive judgment of intent.

## Optional — CSV row (for submission to your instructor)

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-24 Design and Enhance Map Component UI and Functionality,2,3,3,3,6,4,7,4,3,1,0,2026-11-14
```
