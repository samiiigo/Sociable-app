# Research: Connecting the Parser with the Fetcher and Backend

1. **Title:** Connecting the event parser with the fetcher and backend POST API.

2. **Why I am doing it:** I want to understand how the overall system works together, including how the fetcher provides raw HTML and its source URL to the parser, how cloud infrastructure supports the fetcher's scaling, and how parsed event information is sent to the backend using its POST API.

3. **What I expect to learn:** I will talk with the fetcher and backend teammates to understand how their components work with the parser. I will confirm the incoming HTML and URL format, the backend POST endpoint and required event fields, and how its API key must be sent. I also want to understand how Azure supports the overall system, including how cloud resources and instances are created, how the fetcher scales, and how RabbitMQ manages the queueing and distribution of fetching jobs. This will help me understand how the cloud infrastructure, fetcher, parser, and backend work together.

4. **What I expect to do with it:** I will document a sample input from the fetcher and a sample POST request. I then plan to work with the parser to process the fetched HTML and URL using parse_events(), and implement a backend client function that converts each Event to the required JSON and sends it using the API key. I will also document my understanding of how the fetcher, RabbitMQ, cloud instances, and backend fit together in the overall workflow.

5. **Dependent Jira tasks:** SCRUM-78 — Send Parsed Events to Backend API.