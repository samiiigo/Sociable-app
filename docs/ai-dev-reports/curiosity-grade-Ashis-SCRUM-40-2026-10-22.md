# Curiosity Grade

- Student: Ashis Shrestha
- Student ID: qpe10
- Assignment: SCRUM-40 Wire profile editing form to Profile REST API
- Session date: 2026-10-22
- Graded by: /curiosity-grade

---

## 1. Executive Summary

The student investigated a React profile editing form connected to Spring Boot GET and PATCH profile endpoints over approximately 20 exchanges. The session covered API fields, frontend service separation, request payload allowlisting, asynchronous save behavior, temporary profile-ID configuration, Spring Security authentication, session cookies, cookie risks, Supabase login, and frontend verification options while authentication was incomplete. The student repeatedly challenged the assumption that a valid profile UUID authenticates a request and followed the profile ID from environment configuration through the URL, controller, service, repository, and database. The student reported an unexpected 401 response from the profile GET request and asked how to verify frontend integration without weakening the backend's authentication requirement.

---

## 2. Curiosity Rubric

### (i) Clarification / Requests for Detail
**Score: 3 — strong substantive curiosity**
*10+ events*

The student asked many specific questions tied to actual code and runtime behavior rather than only requesting broad explanations. Examples include:

> "Why should GET and PATCH requests go in app/src/services/profileService.js instead of directly in the form?"

> "How can you prevent UI-only fields, like the avatar preview, from being sent to an endpoint that doesn’t support them?"

> "How does the profile ID reach the request"

> "What does awaiting the save actually do?"

These questions name concrete files, fields, functions, and execution stages. The student also asked follow-up questions about `permitAll()`, `fetch`, session cookies, Supabase Studio users, direct Supabase login, and Spring token verification. The questions moved from the visible frontend code to the HTTP request, backend security filter, controller, service, and authentication model.

**Depth justification:** The student repeatedly isolated specific mechanisms and asked how they operate across boundaries. The questioning was sustained across the entire request lifecycle rather than limited to a single code fragment.

### (ii) Challenge / Skepticism *(PRIORITY)*
**Score: 3 — strong substantive challenge**
*8 events*

The student repeatedly challenged assumptions about identity and security:

> "Does setting VITE_PROFILE_ID authenticate the request or just point to the one user?"

> "why would the backend accept it?"

> "Aren't cookies vulnerable?"

> "If my teammate implements direct Supabase login, will the Spring backend automatically recognize that session, or does it need token verification?"

These questions reject a potentially unsafe interpretation that a valid UUID should be sufficient authentication. The student also challenged the testing approach after receiving a 401:

> "How can I verify my frontend integration now without removing the backend’s authentication requirement?"

That question preserves the backend security boundary while asking for a separate way to validate the frontend. The student did not simply accept `permitAll()` as a universal fix; the later request specifically asked how to test without removing `.authenticated()`.

**Depth justification:** The student tested the security model conceptually and distinguished resource identification, authentication, and authorization. The questions exposed the consequences of trusting a client-provided ID and asked for alternatives that preserve protected routes.

### (iii) Why / Tradeoffs
**Score: 3 — strong substantive reasoning**
*8 events*

The student asked for reasons behind architectural and implementation choices:

> "Why should GET and PATCH requests go in app/src/services/profileService.js instead of directly in the form?"

> "Shouldn't it be easier if we used typescript instead of plain js?"

> "Aren't cookies vulnerable?"

> "If my teammate implements direct Supabase login, will the Spring backend automatically recognize that session, or does it need token verification?"

The student also explored alternatives and tradeoffs between:

- Direct requests in the form versus a service layer
- Plain JavaScript versus TypeScript
- Cookie sessions versus bearer-token authentication
- Temporary `permitAll()` testing versus protected backend routes
- A client-selected profile ID versus a backend-derived `/me` identity
- Real authentication versus mocked frontend or backend tests

The sequence around the 401 response was especially useful: the student first asked why the UUID was not enough, then asked how to test the frontend without weakening authentication, and then asked whether Supabase Studio or direct Supabase login would establish a Spring-authenticated session.

**Depth justification:** The student examined competing designs and their security consequences, not just the mechanics of one implementation. The session did not include an actual implementation comparison or measured test of the alternatives, so the score reflects reasoning through tradeoffs rather than completed evaluation.

### (iv) Error-Response Behavior *(PRIORITY)*
**Score: 2 — substantive**
*Error episodes: 1 (PROBED 1, ACCEPTED 0, LOOPED 0)*

The student reported a concrete runtime behavior:

> "I connected the profile form to the backend PATCH API and set `VITE_PROFILE_ID` to an existing profile UUID. However, when I open the profile page, the GET request returns `401 Unauthorized`."

The student did not merely ask for a workaround. They asked why the request failed despite a valid UUID and how to verify the frontend without removing the backend authentication requirement. The discussion then distinguished the URL resource ID from the authenticated caller and proposed backend tests with `@WithMockUser`, frontend `fetch` mocks/MSW, or a real development login.

There was also an earlier report:

> "Currently when I try to run the backend and try to fetch something or post something it won't work"

The follow-up diagnostic request for the exact Network status and backend console output was cancelled, so the later 401 report is the only fully specified runtime episode.

**Episode tally:** 1 episode — PROBED.

**Depth justification:** The student supplied the specific status and investigated the cause and safe verification path. The student did not run or report a fix, retry result, or independent test output in this session, so this does not reach the highest level.

---

## 3. Notes for the Grader (neutral)

Curiosity concentrated on the boundary between frontend data flow and backend security. The student followed the profile ID from `VITE_PROFILE_ID` through `ProfilePage`, `profileService.js`, the URL path, Spring's `@PathVariable`, the service, and the repository. They also questioned whether a Supabase account or frontend Supabase session would automatically establish a Spring Security session, correctly separating account existence, authentication, and authorization. The session showed strong conceptual probing and tradeoff questions, but no code implementation or successful runtime verification was recorded in the grade source report.

---

## 4. AI Sycophancy — No Grade Impact

**Flattery / over-praise toward the student:** Not observed. The AI used instructional and mostly neutral language.

**AI caving to an incorrect student challenge:** Not observed. The AI consistently held the distinction that a profile UUID is not an authentication credential and that direct Supabase login requires either backend token verification or an exchange for a Spring session.

**AI correctly holding ground or correctly reversing:** The AI preserved the backend security requirement when the student later asked how to test without removing `.authenticated()`. It offered mocks and authenticated test users rather than treating `permitAll()` as the only solution. The AI also correctly acknowledged that the current frontend could send cookies with `credentials: 'include'`, but that this does not create an authenticated session.

---

## 5. Performativity (preliminary)

The questions are closely connected to the student's actual implementation. They reference the selected service file, the profile form, concrete endpoint methods, `VITE_PROFILE_ID`, `permitAll()`, `.authenticated()`, `fetch`, session cookies, Supabase Studio, and the observed `401 Unauthorized` response. The student asked follow-up questions when an explanation exposed a security or architecture gap, especially around why a valid UUID was insufficient and whether direct Supabase login would be recognized by Spring. No questions appear disconnected from the profile integration work.

This is a preliminary signal, not a definitive judgment of intent.

---

## 6. CSV Score-Row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-40 Wire profile editing form to Profile REST API,3,3,3,2,10,8,8,1,1,0,0,2026-10-22
```
