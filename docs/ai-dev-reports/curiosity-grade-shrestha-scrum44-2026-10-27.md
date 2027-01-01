# Curiosity Grade

Source report: `curiosity-report-shrestha-group-rsvp-2026-10-27.md`

## 1. Executive summary
The student designed group RSVP for Sociable: schema, APIs, frontend, flows, abuse limits, then a messaging-ready architecture, an architecture markdown file, and a React UI with Join/Leave/Create. Curiosity shows up mainly as product/design pressure — alternatives and a recommendation, multiple groups vs one, RSVP-first rules that replace the AI’s earlier “group = RSVP” model, and a question about how the UI flow works with no backend. One UI bug is reported (owner should see Delete group) and fixed without further probing. Self-context was blank; that changes nothing below.

Scores: (i) 2  (ii) 3  (iii) 3  (iv) 1

## 2. Curiosity rubric

### (i) Clarification / requests for detail — 2
Ungraded event count: 4

Quoted evidence (student turn after the first architecture answer):

> what would the database look like?

Quoted evidence (later):

> give a complete uder flow of how the feature works

Quoted evidence:

> What will happen in the group, what can the user do after joining a group

Quoted evidence:

> how am i gonna handel multiple groups for one event

Depth: these ask the AI to expand or pin down parts of an answer already in play (tables, multi-group handling, end-to-end flow, post-join behavior). That engages the prior design rather than a bare “explain more.” None of them test a claim or force a correction, so this stays substantive (2), not incisive.

### (ii) Challenge / skepticism — 3
Ungraded event count: 3

Quoted evidence (after the local UI was wired and appeared to support the full flow):

> why can i do all the user flow stuff without the backend?

Quoted evidence (redirecting the AI’s earlier Option A / “group = RSVP” framing):

> my intended flow is:
> user opens an event page and sees who all are going(rsvpd)
> they can either create a group or join existing
> joining a group requires the user to rsvp first
> user cannot join more than one group
> …

Quoted evidence (correctness of the built UI):

> there is a bug where if you are the owner the button should be delete group

Depth: the backend question exposes a real gap — the demo was not persistence — and forces an accurate account of in-memory state. The intended-flow turn rejects the prior model and locks RSVP-first / one-group rules. The owner-button turn names incorrect shipped behavior. One question at the depth of the backend check is enough for a 3.

Supporting evidence under (ii), not a separate score: the Evidence Appendix records building and adjusting the UI in-session; there is no separate compile/test run cited as student-requested verification beyond exercising that UI.

### (iii) Why / tradeoffs — 3
Ungraded event count: 3

Quoted evidence:

> what other architectures can we use for this feature? explain which one you recommend.

Quoted evidence:

> should events support multiple user rsvp groups or only one group?

Quoted evidence:

> Give me agood architecture to setup this feature given that i will add the messaging feature in the future

Depth: the alternatives question asks for options and an explicit recommendation — a real design tradeoff, not only “how do I build it.” Multiple-vs-one forces a product choice with spam/UX consequences. The messaging constraint asks how today’s schema stays compatible with a later chat boundary. That depth earns a 3.

### (iv) Error-response behavior — 1
Ungraded event count: 1 episode

Quoted evidence (Section 3 / transcript):

> there is a bug where if you are the owner the button should be delete group

Depth: the student reports unexpected UI behavior and states the expected label. The AI applies a Delete-group fix; the transcript shows no follow-up asking why Leave appeared for owners, what delete vs leave should do to members, or alternatives. That is report-and-accept of the first fix (ACCEPTED), not a probe of the failure. Surface (1).

Error episodes: 1 (PROBED 0, ACCEPTED 1, LOOPED 0)

## 3. Notes for the grader (neutral)
Curiosity is concentrated in the architecture/product stretch: database shape, multi-group handling, alternative architectures, multiple vs one, abuse limits, full flow, post-join behavior, the student’s RSVP-first rules, and messaging-ready design. After that, the student assigns documentation and UI work (`rsvparchitecture.md`, React group RSVP screens, Groups-tab event label) and accepts those deliverables. The backend question and the owner-button bug sit after the UI lands; the former probes the demo’s meaning, the latter is a directed fix request.

## 4. AI Sycophancy — No grade impact, for your awareness
No “Great question!” / “Excellent point!” style flattery appears in the AI turns.

The AI did not cave to an incorrect student challenge. When the student said the owner button should be Delete group, that matched the locked product rules; the AI corrected the UI accordingly. When the student asked why the flow worked without a backend, the AI did not invent an API — it described local `groups` / `rsvpEventIds` state. Mild affirmations such as “Your flow is coherent” and “That fits cleanly” appear; they are not scored.

## 5. Performativity (preliminary)
The stronger questions name concrete forks (architectures A–F / recommend one; multiple groups vs one; RSVP-before-join; messaging later; why UI works without backend). They are tied to the design just discussed rather than generic prompts. This is a preliminary signal, not a definitive judgment of intent.

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,group RSVP architecture,2,3,3,1,4,3,3,1,0,1,0,2026-10-27
```
