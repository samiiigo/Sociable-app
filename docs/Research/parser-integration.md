# Research: Connecting the Parser with the Fetcher and Backend

1. **Title:** Connecting the event parser with the fetcher and backend POST API.

2. **Why I am doing it:** I want to understand how the overall system works together, including how the fetcher provides raw HTML and its source URL to the parser, how cloud infrastructure supports the fetcher's scaling, and how parsed event information is sent to the backend using its POST API.

3. **What I expect to learn:** I will talk with the fetcher and backend teammates to understand how their components work with the parser. I will confirm the incoming HTML and URL format, the backend POST endpoint and required event fields, and how its API key must be sent. I also want to understand how Azure supports the overall system, including how cloud resources and instances are created, how the fetcher scales, and how RabbitMQ manages the queueing and distribution of fetching jobs. This will help me understand how the cloud infrastructure, fetcher, parser, and backend work together.

4. **What I expect to do with it:** I will document a sample input from the fetcher and a sample POST request. I then plan to work with the parser to process the fetched HTML and URL using parse_events(), and implement a backend client function that converts each Event to the required JSON and sends it using the API key. I will also document my understanding of how the fetcher, RabbitMQ, cloud instances, and backend fit together in the overall workflow.

5. **Dependent Jira tasks:** SCRUM-78 — Send Parsed Events to Backend API.

## SCRUM-86 — What I learned about the parser integration

I researched how the fetcher, parser, and backend fit together. Our team has decided to send parsed events through the backend team's existing POST API. Once the fetcher-to-parser connection is in place, I will start working on that POST connection for **SCRUM-78**.

## How the data moves

```text
Scheduler → RabbitMQ fetch.requests → Fetcher
                                      ├─ stores HTML in Azure Blob Storage
                                      └─ publishes a storage key to fetch.results
                                              ↓
                                   Parser reads the HTML
                                              ↓
                              parse_events(html, source_url)
                                              ↓
                                 list[Event] → backend POST API
```

The scheduler creates fetch jobs, while RabbitMQ holds and distributes them. The fetcher stores large HTML pages in Blob Storage and sends the parser a small message pointing to the page. `parse_events()` can return several `Event` objects from one page, so those events can be collected before they are sent to the backend.

## What I learned about scaling and failures

RabbitMQ does not create more workers. KEDA watches queue depth and asks Kubernetes to add pods within the configured limit. More pods do not always help: a website may rate-limit requests, and a stopped worker may cause a job to be delivered again. The POST connection therefore needs to handle temporary failures and possible duplicate submissions.

## How this affects SCRUM-78

The team's `Event` model has a `to_dict()` method, but the parser-side backend client must still match the POST API's required JSON fields. After the fetcher-to-parser handoff is ready, I will work on sending events to that API with the agreed API-key header, a timeout, and response handling. The key's value should be supplied at runtime rather than committed to the repository.

## Sources

- The team's fetcher `Architecture.md` for the queues, Blob Storage handoff, and scaling design.