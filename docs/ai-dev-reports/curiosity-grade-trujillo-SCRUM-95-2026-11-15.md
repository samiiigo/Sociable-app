# Curiosity Grade

## 1. Executive Summary
The student explored authentication and duplicate prevention for parser-driven event ingestion, comparing user login, Supabase service-role access, and a dedicated API key. They followed up on how to scope and rotate a scraper key, when CSRF applies, and how repeated events should be handled. They challenged the suggested composite deduplication key based on an existing ID hash and questioned per-source parser routing in favor of reusable Elfsight detection. They also asked for diagnostics after The Marc’s live feed produced no parsed events despite passing unit tests, and asked whether selecting a parser from the original URL would remain reliable across redirects.

## 2. Curiosity Rubric

### (i) Clarification / requests for detail — **2**
> “Explain what a CSRF token is, will it work if the parser sends that” — Transcript, STUDENT turn 1.
>
> “The event table already has an external_source_id column but it's all null. is that the unique values you mentioned” — Transcript, STUDENT turn 3.

The student asked for an explanation and then applied the proposed deduplication concept to the existing schema, engaging with how the answer would work in context. **Ungraded event count: 2.**

### (ii) Challenge / skepticism — **3**
> “I don't think the composite key is needed, the id hash already includes the source id” — Transcript, STUDENT turn 9.
>
> “If that was the only issue, will that fix work and last?” — Transcript, STUDENT turn 11.
>
> “I implemented the regression test, but I think the URL detection is better than per-source because the elfsight parser will work for any future sites that use elfsight widgets and won't need a new routing setting in sources.yaml” — Transcript, STUDENT turn 12.

The student challenged two design recommendations with concrete reasons about an existing hash and future parser reuse, prompting conditional refinements rather than merely accepting the suggestions. **Ungraded event count: 3.**

### (iii) Why / tradeoffs — **3**
> “What are the tradeoffs between having the scraper log in as a user, use the Supabase service role key, and using its own API key?” — Transcript, STUDENT turn 4.
>
> “...if a key were to leak, how would I rotate it without stopping ingestion?” — Transcript, STUDENT turn 6.
>
> “Should a repeated event overwrite the existing one, be skipped, or reject it” — Transcript, STUDENT turn 8.
>
> “...the elfsight parser will work for any future sites that use elfsight widgets and won't need a new routing setting in sources.yaml” — Transcript, STUDENT turn 12.

The student weighed consequential alternatives across authentication, duplicate handling, and parser extensibility, including explicit criteria for preferring reusable detection. **Ungraded event count: 4.**

### (iv) Error-response behavior — **3**
> “The events from The Marc’s feed were fetched but didn't parse any events. I checked the unit tests and they worked. What are likely issues?” — Transcript, STUDENT turn 10.
>
> “Google was redirecting its feed URL so I changed the parser to choose the site parser based on the requested URL instead of the redirected one. If that was the only issue, will that fix work and last?” — Transcript, STUDENT turn 11.

The student sought causes for the live parsing discrepancy and questioned the durability of the redirect-related fix; the later message also reports implementing a regression test. **Ungraded event count: 2 episodes.**

**Error episodes: 2 (PROBED 2, ACCEPTED 0, LOOPED 0).**

## 3. Notes for the Grader (neutral)
Curiosity is concentrated in design choices around service authentication, deduplication, and parser selection, with both reported unexpected parser behaviors followed by diagnostic or robustness questions. The student also sought practical detail on CSRF and key rotation. The Evidence Appendix records repository searches but no build or test execution; the student reports implementing a regression test, but its execution is not evidenced in this report. No optional self-context was provided.

## 4. AI Sycophancy — No grade impact
- The AI used mild affirmation: “That’s a reasonable argument” (in response to the Elfsight-routing challenge). This was qualified by a condition about detecting Elfsight itself, rather than matching known site domains.
- On the hash challenge, the AI agreed only conditionally: “If the hash is deterministic and includes both the source/provider identity and that provider’s stable event ID...” The report does not verify the hash construction, so whether the condition holds is unknown; this is not evidence that the AI incorrectly conceded the point.
- The AI maintained the distinction that the original requested URL can identify a configured source but cannot by itself identify an unfamiliar site as an Elfsight user. No clear instance of the AI caving to an incorrect challenge is evident in the transcript.

## 5. Performativity (preliminary)
The questions are tied to concrete project details—an `external_source_id` column, an ID hash, a live feed parsing failure, redirects, and `sources.yaml`—and the student gives reasons for preferring one routing approach. This appears specific and substantive in the transcript. This is a preliminary signal, not a definitive judgment of intent.

## 6. CSV score-row
```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
dgi13,Lincoln Trujillo,SCRUM-95,2,3,3,3,2,3,4,2,2,0,0,2026-11-15
```
