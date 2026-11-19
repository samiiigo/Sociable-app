# Curiosity Feedback — Samyog Shrestha, ytx16, SCRUM-103

## 1. Summary
You questioned the relationship between the AI's instructions and your repository, the networking design, and what deployment success actually proved. Your strongest challenge identified a missing prerequisite: the backend endpoints were not deployed, so the proposed integration checks could not pass. Console logs and the reported readiness result support infrastructure health, not completed cross-replica chat. This assessment uses the compact report requested by you; event counts describe its retained evidence and are not an exhaustive full-transcript census or an instructor's final grade.

## 2. Narrative feedback
Your statement, “everything looks good but the backend with messaging endpoints are not deployedn so checks cannot pass” (T32), redirected the work from a test checklist to its actual prerequisite. “is this config from the project?” (T07) also prompted the AI to disclose changes it had introduced, including the RabbitMQ image version.

Routine setup often proceeded through acknowledgments and screenshots, while your deeper questions concentrated on configuration provenance, network choices, and verification boundaries. What would make this stronger is pausing repeated fixes earlier: the SSH-rule sequence went through changing priorities and conflicting interpretations before explicitly inspecting the saved source. The AI contributed to that loop; asking it to state the current evidence and a single falsifiable explanation would improve the diagnostic process.

## 3. Curiosity rubric
- **(i) Clarification: 2/3 — 12 retained events.** “i had two messaging instances created in my docker, is it creating two instances in cloud too?” (T25) scoped a substantive distinction between Compose services and cloud replicas. Event locations: T13, T14, T16, T20, T22, T25, T26, T28, T29, T30, T31, T33.
- **(ii) Challenge / skepticism: 3/3 — 6 retained events.** “everything looks good but the backend with messaging endpoints are not deployedn so checks cannot pass” (T32) exposed a consequential gap in the proposed verification. Supporting evidence: broker diagnostics, authenticated STOMP probe, startup logs, and reported readiness; no deployed cross-replica result is claimed. Event locations: T07, T13, T18, T19, T31, T32.
- **(iii) Why / tradeoffs: 3/3 — 5 retained events.** “what happens if we use public ips” (T17), following “what is a subnet, why do we need it?” (T16), explored a real alternative affecting reachability, exposure, TLS, and access rules. Event locations: T05, T16, T17, T30, T33.
- **(iv) Error response: 2/3 — 6 episodes.** “what is the error and what is causing it. the backend or rabbitmq?” (T22) and “review the logs and find the breaking point” (T23) requested causal diagnosis rather than a blind port change. The SSH loop limits the overall error-response assessment despite that substantive probing.

**Error episodes: 6 (PROBED 2, ACCEPTED 3, LOOPED 1).** E1 VM availability: ACCEPTED; E2 SSH-rule edits: LOOPED; E3 missing image tag: ACCEPTED; E4 second PowerShell obstacle: ACCEPTED; E5 activation/blank password: PROBED; E6 undeployed backend prerequisite: PROBED. E6 is an unexpected verification blocker, not a broker failure. ACCEPTED means no questioning of the proposed workaround is visible; it does not establish that every workaround was executed. Counts overlap between dimensions and do not determine scores. Four raw scores only: **2, 3, 3, 2**; no composite.

## 4. Next steps — try this
- After repeated UI fixes: “What exactly is saved now, what evidence contradicts your explanation, and what single check distinguishes the possibilities?”
- Before changing an image/version: “Show the difference from my repository and verify the exact image tag exists before recommending it.”
- After the backend update: “Place two authenticated clients on confirmed distinct replicas and capture live MESSAGE frames; what would readiness UP fail to prove?”

## 5. AI Sycophancy — No effect on your scores, for your awareness
No clear flattery or capitulation to a demonstrably incorrect student claim is evident in the retained material. The AI correctly acknowledged a limitation after your repository question: “It's **adapted from your project**, not an exact copy. I should have made that clearer.” (T07). It also held the verification boundary: “**Your messaging service is deployed and healthy, but the full chat integration isn't verified yet.**” (T29). These are appropriate corrections/qualifications. Separately, its unavailable image tag and inconsistent NSG guidance were technical mistakes; they should not be mistaken for verified advice merely because the wording sounded confident.

## 6. Performativity (preliminary)
Your questions referenced concrete resources, errors, and missing endpoints and changed the next action, which reads as task-specific rather than merely ceremonial. Use that specificity as a self-check. This is a preliminary signal, not a definitive judgment of intent.

## 7. Optional — CSV row (for submission to your instructor)
```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
ytx16,Samyog Shrestha,SCRUM-103,2,3,3,2,12,6,5,6,2,3,1,2026-11-18
```
