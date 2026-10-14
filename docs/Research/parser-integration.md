# Research: Connecting the Parser with the Fetcher and Backend

1. **Title:** Connecting the event parser with the fetcher and backend POST API.

2. **Why I am doing it:** I want to learn how my parser will receive raw HTML and its source URL from the fetcher, and how to send the parsed event information to the backend using its POST API.

3. **What I expect to learn:** I will talk with the fetcher and backend teammates about how their components will connect to my parser. I will confirm the incoming HTML and URL format, the backend POST endpoint and required event fields, and how its API key must be sent. This research will affect `event_parser.py` and the planned integration and backend POST modules.

4. **What I expect to do with it:** I will document a sample input from the fetcher and a sample POST request. I then plan to write a function that passes the HTML and URL to `parse_events()`, and a backend client function that converts each `Event` to the required JSON and sends it using the API key.

5. **Dependent Jira tasks:** SCRUM-85 — Connect Parser to Fetcher Output; SCRUM-78 — Send Parsed Events to Backend API.
