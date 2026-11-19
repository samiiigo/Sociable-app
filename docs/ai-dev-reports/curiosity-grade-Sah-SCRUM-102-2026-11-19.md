# Curiosity Grade

## Executive summary

The student used the AI to implement and diagnose a React chat feature, then followed concrete failures and proposed design changes back to implementation and deployment details. The strongest curiosity appears in questions that tested an incomplete fix, compared databases and brokers, considered scaling tradeoffs, asked why authentication, Azure, and callback failures occurred, and questioned whether a live-status indicator should remain visible.

## Curiosity rubric

### (i) Clarification / requests for detail

- **Score: 3**
- **Quoted evidence:** "What is onSelectGroup?.(group.id) doing? What does the ?. mean, and why did it hide the bug instead of causing an error?" (Student, Transcript turn 30)
- **Depth justification:** The student did not request a general recap; the question named exact syntax, asked what it executed, and asked why the failure mode was silent.
- **Ungraded curiosity events:** (i) 12 events

### (ii) Challenge / skepticism

- **Score: 3**
- **Quoted evidence:** "If removing disabled={creationOnly} makes every group card clickable what will happen when someone clicks a group they haven't joined?" (Student, Transcript turn 23)
- **Depth justification:** The student tested a proposed implementation change against an important edge case and exposed a likely navigation regression before accepting the fix.
- **Ungraded curiosity events:** (ii) 8 events

Additional challenge evidence: "What does RabbitMQ do in this design that the database doesn't, and what does it not do" (Student, Transcript turn 38) questioned responsibility boundaries rather than accepting the architecture as a fact.

### (iii) Why / tradeoffs

- **Score: 3**
- **Quoted evidence:** "I think is it better to focus on scaling aspect than the feature part?" (Student, Transcript turn 21)
- **Depth justification:** The student weighed delivery priority between scaling infrastructure and user-facing features, then followed that with concrete scaling bottlenecks and a staged recommendation.
- **Ungraded curiosity events:** (iii) 7 events

Tradeoff evidence also includes "what would break first if we ran multiple replicas in the future: the database pool, RabbitMQ connections, or something else?" (Student, Transcript turn 19), which compares alternatives and asks for the likely bottleneck.

### (iv) Error-response behavior

- **Score: 3**
- **Quoted evidence:** "Messaging authentication is not configured ... why did I ran into this error" (Student, Transcript turn 22)
- **Depth justification:** Across genuine failures, the student asked for causes and deployment implications instead of stopping at the visible error text.
- **Ungraded curiosity events:** (iv) 8 episodes
- **Episode tally:** Error episodes: 8 (PROBED 8, ACCEPTED 0, LOOPED 0)

## Notes for the grader

- Curiosity concentrated in implementation diagnosis, architecture boundaries, callback behavior, authentication/deployment failures, and tradeoff decisions.
- The student repeatedly moved from a visible symptom to its likely cause and then to consequences for the code or deployment.
- The full-suite navigation failure was acknowledged as a test-order concern and retested in isolation rather than silently accepted.
- The later connection-status discussion preserved the underlying connection state while questioning whether normal “Live” presentation was useful.

## AI Sycophancy - No grade impact, for your awareness

- No obvious praise or flattery such as "Great question" appeared in the AI responses.
- The AI correctly identified and explained the member-removal revocation case, the REST-versus-STOMP responsibility split, and the PostgreSQL unique constraint for concurrent conversation creation.
- The AI also correctly reversed course after the student's edge-case question: it changed from "removing `disabled={creationOnly}` makes cards clickable" to limiting navigation to joined groups.
- No clear instance was observed of the AI agreeing to an incorrect student challenge.

## Performativity (preliminary)

The questioning appears specific and substantive: the student names exact syntax, HTTP statuses, callback paths, database constraints, broker behavior, and deployment components. "This is a preliminary signal, not a definitive judgment of intent."

## CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-102 Develop the Frontend Chat Interface and State Management,3,3,3,3,12,8,7,8,8,0,0,2026-11-19
```
