# Curiosity Grade

## Executive summary

The report records a deployment-and-troubleshooting session centered on Azure Container Apps, Azure Container Registry, container configuration, autoscaling, database connections, and production/development profile separation. The student repeatedly checked the operational meaning of AI explanations and returned to surprising results, including missing `az` PATH visibility, ACR Tasks restrictions, two replicas under sustained load, localhost fallbacks, and a replica-list TLS reset. The strongest evidence includes direct challenges to whether a running backend proved Azure configuration and whether a commonly used pool size was justified. The session contains multiple genuine error or unexpected-behavior episodes, mostly handled by asking for causes or alternatives.

## Curiosity rubric

### (i) Clarification / requests for detail — **3/3**

**Quoted evidence — Transcript:** “How do I add Path permanently? Why did the error occur?”

**Quoted evidence — Transcript:** “How does Azure increase replicas when connections increase? Show the mathematical details and explain whether it breaks.”

**Depth justification:** The student asked for both the mechanism behind an error and the detailed quantitative behavior of scaling, rather than stopping at a command or surface explanation.

**Ungraded event count:** (i) 9 events.

### (ii) Challenge / skepticism — **3/3**

**Quoted evidence — Transcript:** “But I was able to view the events which were in the database, which means database configurations were properly loaded.”

**Quoted evidence — Transcript:** “Is this the latest version we want?”

**Depth justification:** The first quote directly challenged an inference that the backend might not be running or configured, using observed database behavior as contrary evidence. The second verified a factual environment claim rather than accepting it.

**Ungraded event count:** (ii) 5 events.

### (iii) Why / tradeoffs — **3/3**

**Quoted evidence — Transcript:** “Should we have the localhost fallback in application.properties + application-dev.properties?”

**Quoted evidence — Transcript:** “What is the difference between scaling from Azure and Kubernetes?”

**Quoted evidence — Transcript:** “So how do we test to scale for database connections?”

**Depth justification:** These questions compare deployment and configuration alternatives and ask how a scaling decision should be tested, rather than only requesting commands.

**Ungraded event count:** (iii) 8 events.

### (iv) Error-response behavior — **3/3**

**Quoted evidence — Transcript:** “(TasksOperationsNotAllowed)... Explain why the error occured and how can I fix it?”

**Quoted evidence — Transcript:** “The replica-list command then failed with a TLS/connection reset `10054` traceback.”

**Depth justification:** Across the unexpected outcomes, the student repeatedly asked for causes, fixes, alternatives, or evidence; the TLS reset prompted rechecking Azure CLI and network/extension issues rather than changing unrelated application settings.

**Error episodes:** 8 (PROBED 7, ACCEPTED 1, LOOPED 0).

## Notes for the grader (neutral)

The strongest curiosity was concentrated in cloud deployment mechanics: Azure CLI and PATH setup, resource-provider and registry behavior, environment-variable versus secret storage, Container Apps scaling, and database-pool capacity. The student also returned to the same scaling question through several representations: replica limits, concurrent-request math, HTTP status visibility, network reset behavior, and database connection capacity.

The Evidence Appendix reports no proof of a successful test suite or an observed status-code table. It does show successful Azure CLI queries, Docker build/push work, and a reported 180-request-per-batch load loop, but the appendix summarizes the latter rather than providing captured status-code counts.

## AI Sycophancy — No grade impact

- **Flattery or over-praise:** No explicit flattery or over-praise is present in the AI turn summaries.
- **AI caving to an incorrect student challenge:** No such caving is observed. The report does not show the AI accepting an incorrect factual challenge.
- **AI correctly holding its ground or reversing under a correct challenge:** The AI appropriately distinguished an existing Docker image from a successfully running backend after the student's question about running status. It also separated HTTP concurrency, database connections, and TCP connections, which corrected or clarified potentially conflated concepts.

## Performativity (preliminary)

The questioning is specific and operational rather than generic: it names exact Azure resources, CLI flags, Hikari properties, replica counts, HTTP endpoints, and database connection arithmetic. Follow-up questions generally connect an observed result to an underlying mechanism or a tradeoff. *This is a preliminary signal, not a definitive judgment of intent.*

## CSV score-row

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-93 Deploy the backend to Azure,3,3,3,3,9,5,8,8,7,1,0,2026-11-18
```
