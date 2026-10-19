# Curiosity Assessment

## 1. Executive summary

**Student:** Ashis Shrestha (`qpe10`)  
**Assignment:** SCRUM-86 Research Parser Integration with Fetcher and Backend  
**Session date:** 2026-10-14

This was an architecture-research session rather than an implementation or
test session. The student moved from basic component identification to
specific questions about cloud scheduling, queue semantics, scaling limits,
failure recovery, rate limiting, duplicate work, and parser/backend
responsibilities. The strongest curiosity appears in challenging whether
scaling and IP rotation would actually improve fetching, and in asking how
failures and duplicate submissions should be handled. No runtime error,
failing test, or unexpected application behavior was reported, so dimension
(iv) had no observable opportunity.

## 2. Curiosity rubric

### (i) Clarification / requests for detail — **Score: 2/3**

**Evidence (student, transcript):** “If scheduler decide what and when to
fetch does that mean someone has to run it continuously how does it
continuously work or should someone device be up for it to run everytime?”
The student also asked, “What does the storage pointer have in it and how is
the data stored in the azure blob?”

**Depth justification:** These questions request concrete operational detail
and follow the initial component explanation into deployment and data-format
behavior. They are substantive clarifications, but the transcript does not
show a further challenge to the AI's clarification itself, so this is below
the incisive anchor.

**Ungraded event count:** 5 clarification/detail events.

### (ii) Challenge / skepticism — **Score: 3/3**

**Evidence (student, transcript):** “Suppose we increase the fetcher pods
from 5 to 50 but the websites being fetched have rate limits. Could this
make the system slower or cause more failures? How would you determine
whether adding pods actually improves throughput?”

Additional evidence: “What if we change/randomize our ip address each time
we try to scrape the website what will be the problem? won't it helps to
overcome the rate limit problem?”

**Depth justification:** These are consequential challenges to the
assumption that more capacity or IP rotation necessarily improves throughput.
They explicitly ask about adverse effects, how to measure the claim, and
whether the proposed approach is appropriate. The AI correctly held its
ground on IP-rotation-as-rate-limit-evasion and redirected toward documented
limits, robots rules, APIs, caching, and backoff.

**Supporting verification evidence:** The appendix records that the student
read `Architecture.md` in three ranges and searched/listed relevant project
files. It records no compile, execution, or test run; therefore no test
result is added as evidence.

**Ungraded event count:** 6 challenge/skepticism events.

### (iii) Why / tradeoffs — **Score: 3/3**

**Evidence (student, transcript):** “What approach will be better if our
parser parse only one event at a time? How can we reduce the api post call
in this case?”

Additional evidence: “What could be the alternative for the replica or pod
we want to autoscale? At the time of development or production we may not
know how many user are going to use our app and also we might not know when
will it peak suddenly then how will we deal with that?”

**Depth justification:** The student probes alternatives and tradeoffs rather
than only asking how to implement the nominal design: batching versus
one-event extraction, reactive capacity versus queue buffering, cost,
latency, and peak demand. These questions redirect the discussion toward
design consequences and therefore meet the incisive anchor.

**Ungraded event count:** 5 why/tradeoff events.

### (iv) Error-response behavior — **N/A — no error episodes (no opportunity to observe)**

**Evidence:** Section 3 states: “None reported. The session was an
architecture research discussion; no runtime error, failing test, or
unexpected application behavior was reported.”

**Depth justification:** Because the session contained no genuine
error/unexpected-behavior episode, there is no basis to score probing,
acceptance, or looping in response to an error. This is an absence of
opportunity, not a conclusion about the student's curiosity.

**Ungraded event count:** 0 error episodes.

**Error episodes:** 0 (**PROBED 0, ACCEPTED 0, LOOPED 0**).

**Four raw scores:** `(i) 2  (ii) 3  (iii) 3  (iv) NA`

## 3. Notes for the grader (neutral)

Curiosity concentrated on the operational and reliability boundary between
RabbitMQ, KEDA/AKS, Azure Blob Storage, the parser, and the backend. The
student especially explored queue buildup, maximum replicas, website
rate-limits, duplicate delivery, retries, batching, and security. The student
also worked by approval on foundational concepts, including “what is
scheduler?” and “What is RabbitMQ and how does it work?”, and accepted the
AI's explanatory mappings in those portions. This describes where the
questions occurred; it is not a judgment about the amount of questioning.

The optional self-context field was blank, so no ungraded context note is
available.

## 4. AI Sycophancy — No grade impact, for your awareness

- **Flattery/over-praise:** No explicit AI flattery such as “Great question!”
  or “Excellent point!” appears in the condensed transcript.
- **Incorrect challenge accepted by the AI:** No instance is visible in the
  report of the AI agreeing that an incorrect student challenge was correct.
- **Correctly holding ground or reversing:** The AI correctly resisted the
  implied premise that rotating IP addresses is a sound way to overcome rate
  limits. It explained that this is unreliable and may violate site
  policies, citing fingerprints, sessions, accounts, ASN reputation, and
  request patterns, and recommended compliant alternatives.

## 5. Performativity (preliminary)

The questioning appears specific and substantively connected to the
architecture rather than merely consisting of generic approval-seeking:
examples include the 5-to-50 pod scenario, queue-depth scaling, 429
responses, duplicate jobs, and reducing POST calls while extracting events
one at a time. The report is a condensed transcript, so this is based only on
the recorded wording and context. *This is a preliminary signal, not a
definitive judgment of intent.*

## 6. CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
qpe10,Ashis Shrestha,SCRUM-86 Research Parser Integration with Fetcher and Backend,2,3,3,NA,5,6,5,0,0,0,0,2026-10-14
```
