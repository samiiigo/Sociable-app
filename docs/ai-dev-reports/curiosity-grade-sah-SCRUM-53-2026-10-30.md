# Curiosity Grade

## Executive summary

The report documents a focused inquiry into authentication, authorization, profile ownership, avatar storage policies, HTTP status codes, test setup, and defense-in-depth. The student's questions progressively moved from definitions to implementation evidence and then to consequential design risks, including controller-versus-service enforcement, fake-login realism, endpoint coverage, and principal identity stability. The strongest evidence is concentrated in challenge/skepticism and tradeoff questions, with the student repeatedly testing whether the proposed ownership check was complete and robust.

## Curiosity rubric

### (i) Clarification / requests for detail — 3/3

**Quoted evidence:** “Where does the backend get the logged-in user's id from, to compare against the profile id?” (Transcript turn ~8)

**Depth justification:** This asks for the concrete identity flow behind the authorization decision, not merely a restatement of the authentication/authorization distinction; it seeks the exact source and comparison mechanism.

**Ungraded event count:** 5 events.

### (ii) Challenge / skepticism — 3/3

**Quoted evidence:** “The ownership check is called in two places, updateProfile and uploadAvatar. If you add a third write endpoint, what stops you from forgetting it?” (Transcript turn ~19)

**Depth justification:** This exposes a maintainability and coverage gap in the proposed design and tests whether the authorization approach remains safe when the code evolves.

**Supporting verification evidence:** The report records repository inspection of `ProfileController.java`, `SecurityConfig.java`, authentication/session code, and `ProfileServiceTest.java`, plus a focused security review that identified the avatar storage-policy issue.

**Ungraded event count:** 5 events.

### (iii) Why / tradeoffs — 3/3

**Quoted evidence:** “If you move the ownership check into the service, you have to pass the logged-in user's id into every service method. Is that cleaner or messy? And would it be better for the service to just read the logged-in user itself?” (Transcript turn ~23)

**Depth justification:** This directly weighs explicit identity parameters against hidden security-context access and asks about coupling, testability, and reuse—an architectural tradeoff rather than a request for a single implementation recipe.

**Ungraded event count:** 5 events.

### (iv) Error-response behavior — 3/3

**Quoted evidence:** “Why did adding the check break the old 200 tests until you fixed them?” (Transcript turn ~12)

**Depth justification:** The student did not simply accept the test change; they asked why the behavior changed and connected the failure to authentication preconditions. The other indexed episodes also probe the avatar-policy behavior and the possible principal-format regression.

**Error episodes:** 3 (PROBED 3, ACCEPTED 0, LOOPED 0).

## Notes for the grader (neutral)

Curiosity is concentrated on authorization correctness and design robustness. The student asked follow-ups about concrete runtime identity sources, HTTP semantics, test realism, future endpoint coverage, and service-layer coupling. The report also includes several questions that request explanations of existing code and several that ask for recommended changes; the deeper questions challenge whether the proposed solution remains correct under future modifications or alternate callers.

## AI Sycophancy — No grade impact

- No material flattery or over-praise was observed in the AI responses.
- The AI did not appear to cave to an incorrect student challenge. It maintained the distinction between profile-text authorization and the separately identified avatar storage-policy issue.
- The AI correctly acknowledged limitations in its own controller-only recommendation, including: “controller-only authorization has a limitation: other callers could invoke `ProfileService` directly and bypass the check.”
- The AI also correctly identified the principal-format risk when responding to the student's question about changing `authentication.getName()` from a UUID to an email.

## Performativity (preliminary)

The questioning appears specific and substantive rather than generic: it refers to concrete endpoints, status codes, test behavior, identity sources, and future maintenance scenarios. Several questions challenge assumptions in the proposed design and ask for tradeoff analysis. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-53: Enforce ownership and input validation on profile write endpoints,3,3,3,3,5,5,5,3,3,0,0,2026-10-30
```
