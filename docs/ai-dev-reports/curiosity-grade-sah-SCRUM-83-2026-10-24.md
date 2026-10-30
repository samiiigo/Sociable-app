# Curiosity Grade

## Executive summary

The report documents a focused question sequence about SCRUM-83 pagination and filtering changes across repositories, services, controllers, models, security configuration, and the frontend. The student's strongest questioning examined semantic compatibility rather than only syntax: whether an array adapter would silently misrepresent totals, whether `getEventById` would search only page 0, and whether offset pagination remains correct when records are inserted between requests. The student also probed operational and security tradeoffs such as page-size caps on a public endpoint and the absence of a stable ordering. No build or test execution was recorded, so the evidence is primarily code inspection and Git history.

## Curiosity rubric

### (i) Clarification / requests for detail — Score: 3

**Evidence:** “Explain the changes made in EventRepository.java and ProfileRepository.java line by line?”

**Additional evidence:** “Explain the code changes in services, controller files, and models”

**Depth justification:** These requests sought a detailed, cross-layer explanation of the actual implementation rather than a definition alone; the follow-up moved from repository lines to the service/controller/model data flow.

**Ungraded event count:** (i) 6 events

### (ii) Challenge / skepticism — Score: 3

**Evidence:** “If someone calls getEvents() and checks .length, they'll see 20 and think there are only 20 events total. Isn't that silent wrong answer actually worse than the old code that at least failed loudly?”

**Additional evidence:** “Does getEventById search only page 0, so any event on page 5 comes back as "not found" even though it exist?.”

**Depth justification:** The student directly challenged the proposed compatibility approach by identifying a semantic false-success case and then tested a second boundary condition involving resource lookup versus paginated collection lookup.

**Supporting verification evidence:** The report records inspection of the frontend consumers, repositories, controllers, configuration, and Git history, but no compile/test run.

**Ungraded event count:** (ii) 5 events

### (iii) Why / tradeoffs — Score: 3

**Evidence:** “What is "filtering" and how is it different from pagination? Why does filtering happen in the database query instead of in Java?”

**Additional evidence:** “/api/events is public as it requires no login. How does page-size capping relate to security here?”

**Depth justification:** The questions ask for causal reasoning and compare alternatives: database filtering versus Java filtering, and page-size limits as an availability control on a public endpoint. Later questions also weigh array compatibility against correct pagination semantics and offset versus cursor behavior.

**Ungraded event count:** (iii) 7 events

### (iv) Error-response behavior — Score: 3

**Evidence:** “The response shape changed from [...] to {content: [...], ...}. Was breaking the frontend avoidable?”

**Additional evidence:** “Someone's on page 0, clicks "Next," and meanwhile a new event gets added. What happens after that? do they see a repeat or miss one? Does it fix automatically?”

**Depth justification:** The student did not merely accept the first proposed integration path. They repeatedly queried concrete failure modes, distinguished loud failures from silent semantic errors, and asked for alternatives such as backend ID lookup and stable/cursor pagination.

**Error episodes:** 5 (PROBED 5, ACCEPTED 0, LOOPED 0)

## Notes for the grader (neutral)

Curiosity concentrated on the interaction between backend pagination semantics and existing frontend assumptions. The student also explored database-query design, public-endpoint resource exhaustion, URL matching, sorting, null ordering, and changing datasets. The report does not show the student applying a fix, running a build, or running tests; the work shown is explanatory investigation and challenge of proposed approaches.

## AI Sycophancy — No grade impact

- No notable flattery or over-praise from the AI was observed in the report.
- The AI did not appear to cave to an incorrect student challenge. When the student challenged the array-wrapper approach, the AI correctly acknowledged that preserving an array shape could silently change the meaning of `.length` and recommended explicit page semantics.
- The AI correctly held its ground on the distinction between `/api/profiles` and `/api/profiles/*`, and on the distinction between public access and availability controls such as page-size capping.

## Performativity (preliminary)

The questioning appears specific and substantive rather than generic: it names concrete endpoint shapes, frontend methods, page numbers, response fields, and concurrency scenarios. The strongest questions identify consequential failure modes that would not be visible from a simple type-level compatibility check. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-83 Implement pagination and filtering for Profile and Event API endpoints,3,3,3,3,6,5,7,5,5,0,0,2026-10-24
```
