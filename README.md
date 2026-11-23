# Sociable App
> Created by Aayush Raj Sah, Ashis Shrestha, Gavin O’Connor, Lincoln Trujillo, and Samyog Shrestha. 
### Who We're Working With
We are a team of students working together to design, build, and test a social platform focused on helping people create meaningful connections through shared experiences.


### What We're Creating
We are creating a social app that allows users to discover events and activities happening in their area and find people who are interested in going with them. Instead of simply finding an event, users can also find others who share their interests and want to experience it together.


### Who We're Creating It For
Our initial audience is San Marcos residents and visitors, particularly college students and young adults looking to meet new people, discover hobbies, and become more involved in the local community. We also want the app to remain useful beyond college by helping people continue building social connections and finding new interests throughout different stages of life.


### Why We're Creating It
We want to make it easier for people to meet new friends, try new activities, and feel more connected to the community around them. Many people may want to attend an event or explore a new hobby but don't know where to start or don't have someone to go with. Our goal is to lower that barrier and make discovering experiences and meaningful social connections more accessible.


## Table of Contents
* [General Info](#general-information)
* [Technology Stack](#technology-stack)
* [Features](#features)
* [Setup](#setup)
* [CI/CD](#cicd)
* [Project Status](#project-status)
* [Room for Improvement](#room-for-improvement)
* [Acknowledgements](#acknowledgements)
* [Contact/Created By](#contact/createdby)


## General Information

<img src="https://raw.githubusercontent.com/aayushraj1425/CS3398-sociable-assests/refs/heads/main/Sociable%20Logo.png" 
     alt="App Logo" 
     style="width:100x; height:100px;">


## Technology Stack

### Fetcher + Scheduler
|Technology|Version|
|---|---|
|httpx|0.27.0 (with [http2] extra)|
|playwright|1.45.0|
|Beautifulsoup4|4.12.3|
|aio-pika|9.4.1|
|azure-storage-blob|12.20.0|
|aiohttp|3.9.5|
|pydantic|2.8.2|
|pydantic-settings|2.3.4|
|structlog|24.2.0|
|tenacity|8.5.0|
|uvloop|0.19.0 (Linux/macOS only)|
|Pyyaml|6.0.1|

### Parser
|Technology|Version|
|---|---|
|Python|3.11.3|
|Beautiful Soup|4.12.3|
|pytest|8.3.4|
|Python standard library (json, re, datetime, urllib.parse, dataclasses)|Included with Python|

### Frontend
|Technology|Version|
|---|---|
|React|19.3.0|
|Vite|v6.4.3|
|Tailwind CSS|4.3.3|

### Backend
|Technology|Version|
|---|---|
|JDK|21|
|Spring Boot|3.3.4|
|Hibernate ORM|6.5.3.Final|
|PostgreSQL|17.6|
|Lombok|1.18.34|
|Apache Maven|3.9.16|

### Database
|Technology|Version|
|---|---|
|PostgreSQL|17.6|
|PostGIS|3.3.7|
|Supabase CLI|2.117.0|
|Docker|29.8.1|


## Features


Map View: Users can navigate a map of San Marcos with pins showing local events.


RSVP: Users can create public RSVPs for events they are going to.


Join RSVP: Users can click on public RSVPs near them and join to create a group.


Profile: Users can create their own profiles and assign their interests.


Friends: Users can view friend suggestions based on interests and add other users as friends.


Schedule: Users can view events they have RSVPed for in chronological order.

User Stories

>As a user, I want to have the ability to sign up/log in into the website

>As a user, I want to be able to see my location on the application in order to see events near me.

>As a user, I can interact with a map on the home page to find events in San Marcos.

>As a developer, I want user data to be stored in a database.

>As a user, I would like to view and interact with the website home page to discover local events
>and activities, so that I can find events I am interested in and connect with other people who want to attend them.

>As a developer, I want the parser to process fetched event data into a consistent format so the application can use it correctly.

>As a developer, I would like to retrieve event and RSVP information through the website backend, so that the home page can display
>current events and opportunities to connect with other users.

>As a user, I want to customize my profile so that I can personalize how I appear to others in the application.

>As a user, I would like to create and join group RSVPs for local events so that I can find other people who are attending the same event and go with them.

>As a user, I would like to customize my profile with my personal information and interests so that other users can learn about me and find people with
>similar interests.

>As a developer, I want a web scraper that is scalable that fetches event information from various websites for a parser to parse for a database.

>As a developer, I want the backend to use cloud resources efficiently so the application remains responsive as user load grows.

>As a user, I want to send and receive realtime messages within RSVP groups I have joined so that I can communicate and coordinate with other attendees.

>As a developer, I want the project deployed to one or more Kubernetics clusters as Azure based microservices with custom domains and HTTPS so that users can access the application securely over the internet.


## Setup
Currently we have not integrated the frontend with the backend so there will be seperate instructions for both:

Prerequisites:
- NPM
- JDK 21
- Maven
- Supabase CLI

Frontend:
- cd app
- npm run dev

Backend:
- cd services/backend
- mvn spring-boot:run


## CI/CD
[Bitbucket Pipelines](bitbucket-pipelines.yml) runs on every push to `dev`, including PR merges. Other branches don't run it.

| Step | What it runs |
|---|---|
| Frontend | `npm ci`, `npm test`, `npm run build` in `app/` |
| Backend | `mvn test` in `services/backend/`, including the PostGIS Testcontainers tests |
| Messaging | `mvn test` in `services/messaging/`, including the Postgres and RabbitMQ Testcontainers tests |
| Fetcher-parser | The offline checks in `services/fetcher-parser/tests/` |

The four test steps run in parallel. If all pass and the push changed `services/backend/`, the pipeline builds the backend image, pushes it to ACR tagged with the commit hash, and deploys it to the `sociable-backend` Container App. To redeploy without changes, go to Pipelines → Run pipeline and pick `deploy-backend`. The frontend deploys separately, through Vercel's Git integration.

**Run the checks locally before merging** (Docker Desktop must be running for the container tests):
```
cd app && npm ci && npm test && npm run build
cd services/backend && mvn test -Dtestcontainers.version=1.21.4
cd services/messaging && mvn test -Dtestcontainers.version=1.21.4
cd services/fetcher-parser && python tests/contract_check.py   # likewise resilience, elfsight, themarc, robots
```
The `-Dtestcontainers.version=1.21.4` flag is needed with Docker 29+. Without it, the container tests are skipped instead of run.

**Setup and known gaps**
- Deploys need the repository variables `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` (secured) and `AZURE_TENANT_ID` from an Azure service principal. Until they are set, the deploy step is skipped.
- `tantra_check.py` from `services/fetcher-parser/tests/` is not in CI yet. 
- The messaging service and the fetcher-parser are tested but not deployed by the pipeline.


## Project Status
Project is: _in progress_


## Sprint 1
<img src="https://bitbucket.org/%7B%7D/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/images/3198846493-Sprint%201%20Burn%20Up%20Chart.png" alt="Sprint 1 Burn Up Chart">

#### Ashis Shrestha — "Designed and built standardized event data, JSON-LD extraction, visible HTML parsing, cleaning, deduplication, and automated tests, providing a consistent list of cleaned Event objects for the future fetcher-to-database pipeline."

- **[SCRUM-13](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-13) — Define Standardized Event Data Format**
  - Branch: [SCRUM-13-define-standardized-event-data](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-13-define-standardized-event-data)
  - Commits: [ebc6fdb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ebc6fdb), [ae82b13](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ae82b13)

- **[SCRUM-27](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-27) — Parse Basic JSON-LD Event Data**
  - Branch: [SCRUM-27-parse-basic-json-ld-event-data](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-27-parse-basic-json-ld-event-data)
  - Commits: [b8111cf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b8111cf), [edd6a16](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/edd6a16), [3db2754](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3db2754), [88643d0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/88643d0)

- **[SCRUM-28](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-28) — Parse Visible HTML Event Data**
  - Branch: [SCRUM-28-parse-visible-html-event](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-28-parse-visible-html-event)
  - Commits: [d0786ac](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d0786ac), [55af5c4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/55af5c4), [012e12b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/012e12b), [8b835df](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8b835df), [1c1dd5a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1c1dd5a), [54bfc80](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/54bfc80)

- **[SCRUM-30](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-30) — Clean and Deduplicate Parsed Events**
  - Branch: [SCRUM-30-clean-and-deduplicate-events](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-30-clean-and-deduplicate-events)
  - Commits: [d65c1d0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d65c1d0), [da819f6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/da819f6)

- **[SCRUM-31](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-31) — Test Event Parser Behavior**
  - Branch: [SCRUM-31-test-event-parser](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-31-test-event-parser)
  - Commits: [66ed23e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/66ed23e), [b3729b6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b3729b6), [e317d5d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e317d5d), [0e6433d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0e6433d), [a7b67ec](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a7b67ec)
  - Pull requests: [PR #8](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/8) — merged into `feature/SCRUM-16-parser`

#### Gavin O'Connor — "Designed and built a functional local database from supabase, which includes: building a schema, desiging the events table, and establishing communication between the backend and database. Also started on user authentication for sign-up and log-in."

- **[SCRUM-19](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-19) — Design the PostgreSQL data models and storage policies within Supabase to support social event entity structures, user profiles, and scraped event feeds**
  - Branch: [SCRUM-19-design-the-postgresql-data-mode](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-19-design-the-postgresql-data-mode)
  - Commits: [79f53f7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/79f53f71738443ed594ba0690d080758f81c75ee),[483dd2e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/483dd2e2819c55bc864fa538252837e1dd88bfe2),[a0bef38](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a0bef38fb048cd1f9bbfe811d4e1675a9639e3e6)
  - Pull requests: [PR #1](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/1) - merged into `main`

- **[SCRUM-20](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-20) — Instantiate the Supabase cloud project and set up automated database migrations for schema deployment**
  - Branch: [SCRUM-20-instantiate-the-supabase-cloud](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-20-instantiate-the-supabase-cloud)
  - Commits: [3f1fe17](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3f1fe17e2094c3dd3e3ebf4999f8e28fa3178ec6), [1943ade](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1943ade6c11ec259591ad8a66d1f179478b9f283)
  - Pull requests: [PR #1](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/1) - merged into `main`

- **[SCRUM-21](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-21) — Integrate the web scraper microservice to push scraped social event data directly into Supabase**
  - Branch: [SCRUM-21-integrate-the-web-scraper](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-21-integrate-the-web-scraper)
  - Commits: [1187d93](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1187d932bb324da07750684f74008ce2e95ba13d),[13d23ca](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/13d23cadc5d7ff21e4ae238060b2595ea7028afc)
  - Pull requests: [PR #1](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/1) - merged into `main`

- **[SCRUM-26](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-26) — Define the authentication model, session management strategy, and user profile data schema**
  - Branch: [SCRUM-26-define-the-authentication-model](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-26-define-the-authentication-model)
  - Commits: [547b006](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/547b006998f721f379fd5bee94c8068627846f32),[8e3701a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8e3701a299b7d7ae0b58891f9964cbdcdc6082d5)
  -Pull requests: [PR #15](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/15) — merged into `dev`

- **[SCRUM-29](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-29) — Supabase Auth integration and backend registration**
  - Branch: [SCRUM-29-implement-backend-with-supabaseauth](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-29-implement-backend-with-supabaseauth)
  - Commits: [43a6c5c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/43a6c5c37ec1b7bd977b2b0af1f4f86903223370)
  - Pull requests: [PR #15](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/15) — merged into `dev`

#### Aayush Raj Sah — "Designed and built the backend REST API layer: Spring Boot scaffolding, Event data model, service implementation, input validation with error handling, and comprehensive unit tests."

- **[SCRUM-67](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-67) — Design Event API endpoints with Spring Boot scaffold**
  - Branch: [SCRUM-67-design-event-api](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-67-design-event-api)
  - Commits: [b29139e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b29139e)

- **[SCRUM-68](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-68) — Design Event data model with full database schema mapping**
  - Branch: [SCRUM-68-design-event-data-model](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-68-design-event-data-model)
  - Commits: [1e255b9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1e255b9), [237b57a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/237b57a), [03f86f5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/03f86f5)

- **[SCRUM-69](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-69) — Implement event service and wire up GET and POST endpoints with Supabase connection**
  - Branch: [SCRUM-69-implement-event-retrieval](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-69-implement-event-retrieval)
  - Commits: [dc73315](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/dc73315), [4244db4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4244db4), [7530b9f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7530b9f)
  - Pull requests: [#3](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/3) — `Merged into feature/SCRUM-18-backend`

- **[SCRUM-70](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-70) — Add request DTO with input validation and global exception handling**
  - Branch: [SCRUM-70-implement-error-handling](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-70-implement-error-handling)
  - Commits: [7da85d9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7da85d9), [337cafe](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/337cafe), [324fe15](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/324fe15)

- **[SCRUM-71](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-71) — Add unit tests for event retrieval, validation, and error handling; add backend service README**
  - Branch: [SCRUM-71-unit-testing](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-71-unit-testing)
  - Commits: [612b0c7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/612b0c7), [e14e7eb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e14e7eb)
  - Pull requests: [#10](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/10) — Merged into `feature/SCRUM-18-backend`

#### Lincoln Trujillo — "Designed and implemented a webscraper fetcher and scheduler that is scalable and dynamically creates jobs as necessitated by the scheduled website. Utilizes Microsoft Azure and RabbitMQ."

- **[SCRUM-56](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-56) — Design the scraper's architecture: site configuration, job queuing/scheduling for horizontal scaling, raw-output contract for parser, retry/backoff error-handling strategy, and onboarding new sites**
  - Branch: [feature/SCRUM-56-architecture](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-56-architecture)
  - Commits: [7c9d978](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7c9d978), [398bb4c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/398bb4c), [2037478](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2037478), [1584b64](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1584b64), [3dd7418](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3dd7418), [862c3b0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/862c3b0), [13a4d1d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/13a4d1d), [24c1912](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/24c1912), [7a38e4e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7a38e4e), [e37ebc8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e37ebc8)
  - Pull requests: [#5](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/5) — Merged into User Story Branch (SCRUM 55)

- **[SCRUM-57](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-57) — Build core scraper service worker to consume queue jobs, fetch pages with rate limiting and headers, and persist raw content**
  - Branch: [feature/SCRUM-57-BuildTheCoreScraperService](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-57-BuildTheCoreScraperService)
  - Commits: [a78a559](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a78a559), [9725ee0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9725ee0), [e4e90e7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e4e90e7), [b197251](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b197251), [71d1a0e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/71d1a0e), [7c9d978](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7c9d978), [398bb4c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/398bb4c), [2037478](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2037478), [1584b64](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1584b64), [3dd7418](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3dd7418)
  - Pull requests: [#4](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/4) — Merged into User Story Branch (SCRUM 55), [#13](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/13) - Merged into `dev`

- **[SCRUM-58](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-58) — Implement config-driven scheduling mechanism for defining site targets, request frequency, and request rules**
  - Branch: [feature/SCRUM-58-defineAndScheduleTargets](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/feature/SCRUM-58-defineAndScheduleTargets)
  - Commits: [862c3b0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/862c3b0), [13a4d1d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/13a4d1d), [02716fd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/02716fd), [7160f2b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7160f2b), [e5044f4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e5044f4), [945c5cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/945c5cb), [ca4b83e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ca4b83e)
  - Pull requests: [#7](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/7) — Merged into User Story Branch (SCRUM 55)

- **[SCRUM-72](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-72) — (Research) Configure Microsoft Azure environment with student subscription**
  - *Note: Setup completed directly on Azure portal and coordinated with CS Help Desk, ITAC, and Central Systems Operations*

- **[SCRUM-73](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-73) — Update fetcher service to support dynamic job spawning for pages listing multiple sub-events**
  - Branch: [feature/SCRUM-73-fetcherMultipleLinks](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-73-fetcherMultipleLinks)
  - Commits: [24c1912](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/24c1912), [02716fd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/02716fd), [7a38e4e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7a38e4e), [e37ebc8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e37ebc8), [27c0461](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/27c0461), [7160f2b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7160f2b), [e5044f4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e5044f4), [945c5cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/945c5cb), [ca4b83e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ca4b83e), [3a36281](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3a36281)
  - Pull requests: [#13](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/13) — Merged into `dev`

#### Samyog Shrestha — "Designed and implemented the core Sociable frontend, including the home page, responsive layouts, event search, settings and theme functionality, and a customizable profile and account interface."

- **[SCRUM-62](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-62) — Design Home Page UI**
  - Branch: [SCRUM-62-design-home-page-ui](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-62-design-home-page-ui)
  - Commits: [8289fac](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8289fac), [bde7222](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bde7222), [25efb26](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/25efb26), [9ed7bd0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9ed7bd0), [a7aed8b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a7aed8b), [a5885b8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a5885b8)

- **[SCRUM-63](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-63) — Implement Home Page Components**
  - Branch: [SCRUM-63-implement-home-page-components](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-63-implement-home-page-components)
  - Commits: [905fabb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/905fabb), [941e252](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/941e252), [04b21c3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/04b21c3), [026af22](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/026af22), [550bbf2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/550bbf2), [08afc55](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/08afc55), [1606553](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1606553), [f7db82d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f7db82d), [a99ce8f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a99ce8f)
  - Pull requests: [PR #2](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/2) — merged into `main`

- **[SCRUM-38](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-38) — Define Profile Fields**
  - Branch: [SCRUM-38-define-profile-fields](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-38-define-profile-fields)
  - Commits: [e86eb3d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e86eb3d), [505c4e5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/505c4e5)

- **[SCRUM-39](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-39) — Create Profile View and Edit Layout**
  - Branch: [SCRUM-39-create-profile-view-layout](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-39-create-profile-view-layout)
  - Commits: [6678920](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6678920)

- **[SCRUM-50](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-50) — Design the React Profile-Editing Interface**
  - Branch: [SCRUM-50-profile-editing-interface](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-50-profile-editing-interface)
  - Commits: [a2a9dcf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a2a9dcf), [90e37dc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/90e37dc), [2f95e80](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2f95e80), [9168f4a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9168f4a), [0bd9806](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0bd9806), [53f8117](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/53f8117)
  - Pull requests: [PR #11](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/11) — merged into `dev`


## Next Steps (for Sprint 2)
### As a team we will:
- Finish integrating the microservices (fetcher, parser, database, frontend, and backend) 
- Inject the data obtained from the fetcher and parser into the database
- Complete user authentication 
- Implement user profiles
- Begin development of our map feature

## Sprint 2
<img src="https://bitbucket.org/%7B%7D/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/images/794906213-Sprint%202%20Burnup%20Chart.png" alt="Sprint 1 Burn Up Chart">

#### Ashis Shrestha — "Researched fetcher, parser, and backend integration, connected parsed events to the backend API, added a responsive, interactive map to the frontend, implemented profile editing and profile picture upload and updates, and created automated tests for profile editing."

- **[SCRUM-86](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-86) — Research Parser Integration with Fetcher and Backend**
  - Branch: [SCRUM-86-research-parser-integration](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-86-research-parser-integration)
  - Commits: [d656c70](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d656c70), [f3dcbed](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f3dcbed), [e9cc2cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e9cc2cb), [1906e05](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1906e05)
  - Pull requests: [PR #24](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/24) — Rebased and squashed into `feature/SCRUM-16-parser`

- **[SCRUM-25](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-25) — Implement a Responsive, Interactive Map in the Frontend**
  - Branch: [SCRUM-25-interactive-frontend-map](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-25-interactive-frontend-map)
  - Commits: [2228e68](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2228e68), [cac9d43](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cac9d43), [6edd6dd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6edd6dd), [dd93551](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/dd93551), [47773b1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/47773b1), [24c9c3f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/24c9c3f)
  - Pull requests: [PR #23](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/23) — Rebased and squashed into `feature/SCRUM-7-event-map`

- **[SCRUM-40](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-40) — Wire Profile Editing Form to Profile REST API**
  - Branch: [SCRUM-40-connect-profile-form-to-api](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-40-connect-profile-form-to-api)
  - Commits: [8f72499](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8f72499), [a6a6d0a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a6a6d0a), [022c2ae](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/022c2ae), [957f156](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/957f156), [8e1db77](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8e1db77), [1ef9aae](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1ef9aae), [2767467](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2767467)
  - Pull requests: [PR #35](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/35) — Rebased and squashed into `feature/SCRUM-37-profile-page`

- **[SCRUM-78](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-78) — Send Parsed Events to Backend API**
  - Branch: [SCRUM-78-post-parsed-events-api](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-78-post-parsed-events-api)
  - Commits: [e289ad5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e289ad5), [e940cc1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e940cc1), [83cfcd1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/83cfcd1), [ae83c56](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ae83c56), [e033925](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e033925)
  - Pull requests: [PR #54](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/54) — Rebased and squashed into `feature/SCRUM-16-parser`

- **[SCRUM-52](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-52) — Implement Profile Picture Upload and Update**
  - Branch: [SCRUM-52-profile-picture-upload](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-52-profile-picture-upload)
  - Commits: [93268b2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/93268b2), [d7f3de9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d7f3de9), [759497c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/759497c), [ba565fe](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ba565fe)
  - Pull requests: [PR #59](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/59) — Rebased and squashed into `feature/SCRUM-37-profile-page`

- **[SCRUM-54](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-54) — Create Unit Tests for Editing Profile Information**
  - Branch: [SCRUM-54-profile-unit-tests](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-54-profile-unit-tests)
  - Commits: [3e9b664](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3e9b664), [6bf2097](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6bf2097), [e803291](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e803291)
  - Pull requests: [PR #60](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/60) — Rebased and squashed into `feature/SCRUM-37-profile-page`

#### Gavin O'Connor - "Finished integrating the database to the cloud and created log-in, sign-up, and log-out logic. Made the react frontend pages for log-in and sign-up. Authentication confirmation is done by Supabase Auth and backend code."

**[SCRUM-79](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-79) — Configure cloud Supabase database deployment**
  - Branch: [SCRUM-79-configure-cloud-supabase](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-79-configure-cloud-supabase)
  - Commits: [e889dac](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e889dac), [a9964e9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a9964e9), [aa5b3b8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/aa5b3b8), [5c28a3f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5c28a3f), [c3b2b94](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c3b2b94)
  - Pull requests: [#30](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/30) — Rebased and squashed into `feature/SCRUM-10-initialize-database`

**[SCRUM-75](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-75) — Token refresh and logout**
  - Branch: [SCRUM-75-token-refresh-and-logout](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-75-token-refresh-and-logout)
  - Commits: [7dd2314](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7dd2314), [5c21f4a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5c21f4a)
  - Pull requests: [#34](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/34) — Rebased and squashed into `feature/SCRUM-6-login-signup`

**[SCRUM-74](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-74) — Backend login and server-side session management**
  - Branch: [SCRUM-74-backend-login-and-server-side](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-74-backend-login-and-server-side)
  - Commits: [92e299d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/92e299d), [9b0e073](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9b0e073)
  - Pull requests: [#31](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/31) — Rebased and squashed into `feature/SCRUM-6-login-signup`

**[SCRUM-34](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-34) — Author unit tests for authentication logic, input validation, session refresh/logout, and backend authentication and authorization**
  - Branch: [SCRUM-34-unit-tests-for-auth](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-34-unit-tests-for-auth)
  - Commits: [9a2ece4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9a2ece4), [86a6c6e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/86a6c6e), [a5c4cdb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a5c4cdb)
  - Pull requests: [#39](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/39) — Rebased and squashed into `feature/SCRUM-6-login-signup`

**[SCRUM-33](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-33) — Build the React signup workflow, frontend and backend input validation, and email verification flow using Supabase Auth**
  - Branch: [SCRUM-33-build-the-react-signup-workflow](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-33-build-the-react-signup-workflow)
  - Commits: [1e14626](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1e14626), [b65ad8f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b65ad8f), [2f53c70](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2f53c70), [2e9cecf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2e9cecf), [4e43578](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4e43578), [3369c9e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3369c9e), [7271bf6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7271bf6), [0117247](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0117247)
  - Pull requests: [#45](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/45) — Rebased and squashed into `feature/SCRUM-6-login-signup`

#### Aayush Raj Sah — "Built the backend Profile API and microservice, added profile picture upload and update via Supabase Storage, implemented pagination and filtering for events and profiles, tuned the database connection pool with environment-specific Spring profiles, containerized the backend with Docker, and enforced ownership-based authorization on profile write endpoints."

- **[SCRUM-41](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-41) — Implement Profile API and Microservice**
  - Branch: [SCRUM-41-profile-api](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-41-profile-api)
  - Commits: [73221c9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/73221c9), [4a3d322](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4a3d322), [2c8b47e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2c8b47e), [2cb938d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2cb938d), [e6dffac](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e6dffac)
  - Pull requests: [PR #21](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/21) — Rebased and squashed into `feature/SCRUM-80-backend-scalability`

- **[SCRUM-81](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-81) — Configure HikariCP Connection Pooling and Spring Profiles**
  - Branch: [SCRUM-81-hikari-spring-profiles](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-81-hikari-spring-profiles)
  - Commits: [0b1f2b3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0b1f2b3), [9a5dbd8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9a5dbd8)
  - Pull requests: [PR #29](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/29) — Rebased and squashed into `feature/SCRUM-80-backend-scalability`

- **[SCRUM-82](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-82) — Implement Profile Picture Upload and Update**
  - Branch: [SCRUM-82-profile-picture-upload](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-82-profile-picture-upload)
  - Commits: [30b8586](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/30b8586), [4d29e8a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4d29e8a), [29bf537](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/29bf537), [5b4673b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5b4673b), [8b4820e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8b4820e), [db811a9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/db811a9), [7508e53](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7508e53)
  - Pull requests: [PR #36](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/36) — Rebased and squashed into `feature/SCRUM-80-backend-scalability`

- **[SCRUM-83](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-83) — Implement Pagination and Filtering**
  - Branch: [SCRUM-83-implement-pagination-and-filter](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-83-implement-pagination-and-filter)
  - Commits: [a574d94](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a574d94), [0fd2995](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0fd2995), [c61ddfb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c61ddfb), [fa41fb5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/fa41fb5)
  - Pull requests: [PR #40](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/40) — Rebased and squashed into `feature/SCRUM-80-backend-scalability`

- **[SCRUM-84](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-84) — Write Dockerfile and docker-compose for Backend**
  - Branch: [SCRUM-84-write-dockerfile](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-84-write-dockerfile)
  - Commits: [c622c35](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c622c35), [15a5a5e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/15a5a5e)
  - Pull requests: [PR #48](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/48) — Rebased and squashed into `feature/SCRUM-80-backend-scalability`

- **[SCRUM-53](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-53) — Enforce Profile Write Authorization**
  - Branch: [SCRUM-53-profile-write-authorization](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-53-profile-write-authorization)
  - Commits: [508588a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/508588a), [a2a8adc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a2a8adc)
  - Pull requests: [PR #62](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/62) — Rebased and squashed into `feature/SCRUM-37-profile-page`

#### Lincoln Trujillo — "Integreated and further developed seperate microservices into a cloud based webscraper using Microsoft Azure, which is also runnable with Azurite and Docker."

- **[SCRUM-59](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-59) — Implement retry logic with exponential backoff for failed fetches, dead-letter handling for jobs that repeatedly fail, and basic anti-blocking measures. Add logging/metrics and alerting hooks so scraper health can be monitored in production.**
  - Branch: [SCRUM-59-implement-retry-logic](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-59-implement-retry-logic)
  - Commits: [4461286](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/44612862fa6a7d5bf0c3e98a6be012725e54b19a), [ebc5bc3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ebc5bc36dd4996cac5dfb9d39a84b6d36622041b), [d1f2294](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d1f2294ccc46afd1f0bd7ac3c1dd60ce08e6a624), [f49254b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f49254b3ddea90e75a72da0c2ba1ca515a09a2d3)
  - Pull requests: [#61](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/61) — Rebased and squashed into `feature/SCRUM-55-fetcher`

- **[SCRUM-60](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-60) — Connect Scheduler to Back End**
  - Branch: [SCRUM-60-connect-fetcher-backend](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-60-connect-fetcher-backend)
  - Commits: [2344243](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/234424388ac036bd1b893cd54073ec796defa9ba), [510c8cc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/510c8cc6afd2fe24ff9132b3f53615c6c415d68e), [e3c4da1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e3c4da1ffd06ca1336a667fa50e8022efb86b886), [bcd05b9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bcd05b9faa193527dbbed91f0cfca82b6aec0478), [edd636a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/edd636a1acf254c969de5747023db5d0e43bcff8), [b6a6657](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b6a6657c5d1d36b30c4c352856368cb3124bfc8c), [c7f6348](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c7f63480d7ed76a701910173e081beebfc25afc4), [0d87044](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0d87044cb5e355e1912165ebccfd3e05f1dc17cf), [d7de0b3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d7de0b3ff0a08f4e2d4d7543d4308b06b046533f), [5bf88f4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5bf88f4dcd485715ae056ea5afc1c412dc3743ea), [5408b35](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5408b35d8a43eb29791905082a212c61d4ceb406)
  - Pull requests: [#47](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/47) — Rebased and squashed into `feature/SCRUM-55-fetcher`

- **[SCRUM-77](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-77) — Connect Fetcher to Parser**
  - Branch: [SCRUM-77-connect-fetcherparser](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-77-connect-fetcherparser)
  - Commits: [29c5780](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/29c5780f06de2633a68fe1e0eef23f15cc4ee15a), [d6b960f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d6b960fb93e293e8479c3ed755a3317ccd56b902), [a7ca1ce](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a7ca1ce7960bdb9c8abd121f0bee6681b67e2101), [6e3f004](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6e3f004e7555293292d658f685d50fe1425ec95e), [99e217a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/99e217a4d482c3399d6cee5d99a2f12bb4b0a8a6), [47d7f37](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/47d7f378ea59534810065a12f5c69a295a69c5f9), [241e531](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/241e53199f70f010137412197f367a4bd9e8b2ad)
  - Pull requests: [#37](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/37) — Rebased and squashed into `feature/SCRUM-55-fetcher`

- **[SCRUM-85](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-85) — Turn Parser into a Deployed Microservice**
  - Branch: [SCRUM-85-Deploy-Parser](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-85-Deploy-Parser)
  - Commits: [d55f72f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d55f72f01b91c4d3911b0ab55c4d5e0d48cd17a6), [f4bca8a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f4bca8a47ef7ea9dbffa860cb1b96a2dc8927706), [8c06ad0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8c06ad0fae96741698a4e66b0433573a15c95528), [991c737](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/991c7372e114453335dfc7a4686a5b27679797c6), [1b2a12b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1b2a12b9132ced919ae9b272a4576094c9b209dd), [52ddac7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/52ddac7776e9fbbbae5d7c2a85d67b7050320833), [8dccdc0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8dccdc05f75ffa855893c7d4671ff5aa57897fe8)
  - Pull requests: [#28](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/28) - Rebased and squashed into `feature/SCRUM-55-fetcher`

#### Samyog Shrestha - "I connected the event backend API to the frontend, made the event features functional, developed the group RSVP feature, wrote unit tests, and optimized frontend performance."

- **[SCRUM-64](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-64) — Connect Frontend to Event API**
  - Branch: [SCRUM-64-connect-frontend-to-event-api](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-64-connect-frontend-to-event-api)
  - Commits: [f63c05c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f63c05cc2cbcc931cb3b5c2560ddf551838d28a0), [45142c3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/45142c31a81cd0e10b06aa8ffce447e7ab12c78e), [36afaae](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/36afaae2182aa07bf6e09d1709c2508b7fd1d32f), [8d081ef](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8d081ef33a45d963f41c87ac279801200c74e9f8), [4f4e542](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4f4e542b8a2cd99d6f65bc0236b99c36158560fb)
  - Pull requests: [#27](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/27) — Rebased and squashed into `feature/SCRUM-12-optimize-performance`

- **[SCRUM-65](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-65) — Implement Event Interaction**
  - Branch: [SCRUM-65-implement-event-interaction](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-65-implement-event-interaction)
  - Commits: [ff3ba6a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ff3ba6a897ce87ae135531413740b8a98d43e88c), [c780ce6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c780ce6546c68135a53a34965f24c193f7f545f8), [ccfac6c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ccfac6c92f8c8d6e01e3f3abc5ae4d70d20e6ce0), [5200452](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5200452b7a5bdf0adf9ba49f78f877b645c85004), [2310260](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2310260ea69dc2234d2aef8ae88740f2f4300870), [8af4735](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8af4735be423b05fae13235b6e74d2067a16baa9), [d7870fb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d7870fb6c5d8ac2b6e9fa6fcdd755d8db1d592f4), [2c7af0f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2c7af0f43c4e9e31e11f971f835390164f3f3d80)
  - Pull requests: [#32](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/32) — Rebased and squashed into `feature/SCRUM-12-optimize-performance`

- **[SCRUM-87](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-87) — Set Up Frontend Routing and Page Navigation**
  - Branch: [SCRUM-87-set-up-frontend-routes](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-87-set-up-frontend-routes)
  - Commits: [a9c89cc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a9c89cc87a2be75484585b8fc56e7a0116c056d1), [18ac783](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/18ac783216210681a1334c214302a3b548b80760), [f561e5d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f561e5d77f104a2fb1203631081860993bf9098e), [9fef8a8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9fef8a8c9a0f242847648308154806c574ce80fc)
  - Pull requests: [#38](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/38) — Rebased and squashed into `feature/SCRUM-12-optimize-performance`

- **[SCRUM-66](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-66) — Unit Testing**
  - Branch: [SCRUM-66-unit-testing](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-66-unit-testing)
  - Commits: [5f63f4c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5f63f4c91b55db18e6256785a0a4fa08e0b0af0f), [a455a6d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a455a6d150eed4891562946b91b1d28beacb704f), [4959d70](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4959d704657b971c62588b1a2fbbb31ffc0181f9), [86cc604](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/86cc604c9cde88e27f2fbabdc4e285cefbbaa735), [ca0e37c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ca0e37c7a6c3b42eb8ddc5c32e248af6cbd74805), [1bfe7e8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1bfe7e83413aca1e859a579b153f7faec89b4dc4), [23779a1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/23779a1031dd4e483f6d2180c584f11291d7022d), [7b40655](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7b406550fc8746c281f09d5cc293af078cf95388)
  - Pull requests: [#43](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/43) — Rebased and squashed into `feature/SCRUM-12-optimize-performance`

- **[SCRUM-88](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-88) — Optimize Event Images to Improve Frontend Scrolling Performance**
  - Branch: [SCRUM-88-optimize-event-thumbnails](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-88-optimize-event-thumbnails)
  - Commits: [b3c2bf7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b3c2bf7e1cd0611d34b9875739b8be1cf93bda63), [1e0d1a7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1e0d1a7d65061db4c143680b0fa252aec8a692d0), [c8b6c7f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c8b6c7fbfaf7e55f459a81ff0afc49c4a8f83df3), [c4ee883](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c4ee8834a6210f33a41af3c51297fbbb2649db38), [01c718b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/01c718bb145eef783b5d453c107f331562357516)
  - Pull requests: [#63](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/63) — Rebased and squashed into `feature/SCRUM-12-optimize-performance`

- **[SCRUM-44](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-44) — Create a Simple React Design for Group RSVPs**
  - Branch: [SCRUM-44-design-rsvp-page](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-44-design-rsvp-page)
  - Commits: [92c9045](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/92c90456d74ba9f5db834416c82b5406ef15850f), [5f2cabe](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5f2cabe7cbfba82363f5ca438866139e8019f242), [eec439f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/eec439ffe44a7b7540980632d61f90ae37de635a), [83026b3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/83026b3c654b60932f65d7847b8fb02bb13080be), [5eb5d37](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5eb5d3746c5d308fc6bbf4c6d50256af4d9ccdf0)
  - Pull requests: [#50](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/50) — Rebased and squashed into `feature/SCRUM-43-rsvp-group`

- **[SCRUM-45](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-45) — Set Up the Group RSVP Database and Backend**
  - Branch: [SCRUM-45-rsvp-backend](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-45-rsvp-backend)
  - Commits: [990e68a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/990e68a6c70e893ffdf7ca375b87f1ea54d2109c), [f5363ad](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f5363ad2249651e296ecf4ed5ab544f1ea841e77), [b42c085](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b42c0857fe963cae9a5f9bbb38e7afb4cec12681), [65b9324](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/65b9324271b3bc06bdb316fc1f3407bd82d119da), [7b62922](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7b629226124ada4a0fc5ac0f5c0458ce2c7b14bc), [814d6f2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/814d6f29ea72c0e4c8c4ee241d30b78e26d4b7f2), [1a095fc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1a095fc422006e9ddd9d58ffe1c145d9eeb9a39d), [e6c7cdc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e6c7cdcd29b56462fb486db089acbdfef9c05bb4), [fea79d4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/fea79d488c490c924296fe288c0d06b75bc7d9eb), [e21693c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e21693cc738fe50900f242947012b4a2bcbde2e2), [468bbae](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/468bbaed907c9d67803bde2829111b34cce8e559), [7377df7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7377df7f1ba4547d3bc5a44265ce06d487c279b8), [2ff31c5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2ff31c5e5de8db573170db07870f8f0e627f9112), [8f4689c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8f4689c846c58d7fbc3843f8ec8499c33982e5aa), [a1d9ce2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a1d9ce2e22a0eb157549efc7ff07c3b0df88f3aa)
  - Pull requests: [#52](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/52) — Rebased and squashed into `feature/SCRUM-43-rsvp-group`

- **[SCRUM-46](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-46) — Implement Group RSVP Join and Leave Interactions**
  - Branch: [SCRUM-46-rsvp-group-interactions](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-46-rsvp-group-interactions)
  - Commits: [0666859](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0666859a96ac6426a28960754d204025e3830815), [7bb22be](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7bb22be681242dd3658305ad76b39f63dcc7b704), [9cba6a1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9cba6a16180483826b980a02bfc1d14bad692305), [778455f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/778455f05ed1a2ab9a5bf0ef20829ac9eb2bab28), [6679ab5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6679ab505ef58bfd4fadeb78a29f839806150632), [7184ea8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7184ea864f1a3f13cbc1ae38f0eab409cb380679), [6ee2170](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6ee21709396ad4f76929bb29eca3d5960337f53b), [4d3db67](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4d3db679e2ff3138dea9a43a3d7d0c3f501c55e0)
  - Pull requests: [#53](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/53) — Rebased and squashed into `feature/SCRUM-43-rsvp-group`

- **[SCRUM-47](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-47) — Implement the Groups Tab**
  - Branch: [SCRUM-47-implement-groups-tab](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-47-implement-groups-tab)
  - Commits: [001a0cd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/001a0cdfcb20e66ce6a2c5605001b9aa62dbb8e1), [2669f17](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2669f170491eb3aceb2dcc3c88fa03db4fbf5456), [7abf49d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7abf49df5e4270e71dd32f5c38bbf948e302b12d), [8108209](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8108209451ca3985351266d1c2ee2874e6bace6e), [75c56ec](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/75c56ec4496fa8c09f154ad0479260eb0d4cbe8c), [164755d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/164755dbba34f366af517a2be8244de4d8d9d574), [aaa4054](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/aaa4054487ed1b2452ca8425cf9b2c80caaf7656), [a0cedae](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a0cedaec01f8b0f395e69d5ca482c5e733678e5e), [9898e97](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9898e971ad5db6a88d76f85284c059f540e5108a), [c16f2c1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c16f2c1641d0442bb760559d843dc29e7b349733), [e513356](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e513356d7caedbc8dd4c6493abd9d568cae67580), [d8f1d64](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d8f1d6449b209afe4a77c1ad6546b32bab0b71ed), [515b4f7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/515b4f704af23ec2288a2dd205d2560e3aba0285), [0e53afe](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0e53afe778b78297bd48ec5c5713c7844b1736e1), [1fec9ec](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1fec9ec79ea0d9a8bdac635a70e74a79be6ddffd), [b1213fd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b1213fd93c23373464e5555e314bff1f1d62b2d8)
  - Pull requests: [#55](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/55) — Rebased and squashed into `feature/SCRUM-43-rsvp-group`

- **[SCRUM-48](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-48) — Add Unit Tests for Group RSVPs**
  - Branch: [SCRUM-48-unit-tests-rsvp](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-48-unit-tests-rsvp)
  - Commits: [6865369](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/68653698c81bcf3323e9e5cb2cc6a76f0932ae91), [8af458f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8af458fd56f6b5b10ec8739ccc9fe57227cbbb42), [a6c0deb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a6c0deb2813d31f0b81b96086011702e46d85af1), [625cd40](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/625cd40d2b3f7286253eca6c2dd5f6e525de3177), [ec1d0cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ec1d0cbae8be10045ed3cd4b9104d3118abf87d6), [db4da17](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/db4da1781894cea08a4b11e398591f5315868fdc), [af73fb9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/af73fb97325bfa838876d5cea711cbc0bf9e38bf), [227a20f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/227a20f8b27123b6fcf83246fa4920be2178a961), [4df6d02](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4df6d02ab9b89f4dbbd51bf967866ca756c654ba), [3091d77](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3091d777a7df48d4fd2fefeae8c9e3640601c0d9), [eafa61b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/eafa61bdc9f46f4697a93a32ff5b3cc909a013b0)
  - Pull requests: [#57](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/57) — Rebased and squashed into `feature/SCRUM-43-rsvp-group`

## Next Steps (for Sprint 3)
### As a team we will:
- Deploy frontend and backend to cloud
- Orchestrate with Kubernetes
- Scale the backend and database services
- Package and organize the backend code
- Improve existing features like event RSVP, profile picture upload, and profile update
- Implement new features like live map integration, messaging, and notifications
- Set up CI/CD pipelines for automated testing and deployment

## Sprint 3
<img src="https://bitbucket.org/%7B%7D/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/images/137463317-Sprint%203%20Burn%20Up%20Chart.png" alt="Sprint 3 Burn Up Chart">

**Ashis Shrestha — "Implemented location normalization, designed and connected the event map, verified coordinates, added map tests and bug fixes, and optimized the frontend user experience."**

- **[SCRUM-32](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-32) — Location Normalization**
  - Branch: [SCRUM-32-location-normalization](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-32-location-normalization)
  - Commits: [99febf9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/99febf9), [f1d74f9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f1d74f9), [bccddbd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bccddbd), [48b886d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/48b886d), [568ce49](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/568ce49), [a95b486](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a95b486)
  - Pull requests: [PR #72](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/72) — Rebase and Squash from `SCRUM-32-location-normalization` to `map`

- **[SCRUM-24](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-24) — Map Component Design**
  - Branch: [SCRUM-24-map-component-design](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-24-map-component-design)
  - Commits: [a9c77ef](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a9c77ef), [aeef71f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/aeef71f), [3f5c641](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3f5c641), [731388a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/731388a), [7e1b3bf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7e1b3bf), [03e41f5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/03e41f5), [9e2d5a1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9e2d5a1), [72e3c57](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/72e3c57), [2fb9664](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2fb9664)
  - Pull requests: [PR #78](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/78) — Rebase and Squash from `SCRUM-24-map-component-design` to `map`

- **[SCRUM-61](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-61) — Connect Map GET and Verify Coordinates**
  - Branch: [SCRUM-61-connect-map-get-verify-coordinates](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-61-connect-map-get-verify-coordinates)
  - Commits: [372031a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/372031a), [de7add3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/de7add3), [bd44fbf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bd44fbf), [c010884](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c010884), [fd22be8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/fd22be8), [ca4e5dd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ca4e5dd), [c7a2ef6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c7a2ef6), [9243a91](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9243a91), [87a0a90](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/87a0a90), [f03ce86](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f03ce86)
  - Pull requests: [PR #84](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/84) — Rebase and Squash from `SCRUM-61-connect-map-get-verify-coordinates` to `map`

- **[SCRUM-36](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-36) — Map Tests and Bug Fixes**
  - Branch: [SCRUM-36-map-tests-and-bug-fixes](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-36-map-tests-and-bug-fixes)
  - Commits: [ac741ad](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ac741ad), [45963ae](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/45963ae), [90c3eec](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/90c3eec), [2aa12d2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2aa12d2), [deb0afa](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/deb0afa), [83276f3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/83276f3)
  - Pull requests: [PR #89](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/89) — Rebase and Squash from `SCRUM-36-map-tests-and-bug-fixes` to `map`

- **[SCRUM-106](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-106) — Frontend UX Optimization**
  - Branch: [SCRUM-106-frontend-ux-optimization](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-106-frontend-ux-optimization)
  - Commits: [41d5f71](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/41d5f71), [0676b31](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0676b31), [cd065fd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cd065fd), [945ed95](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/945ed95), [d71234d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d71234d), [1dde1e4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1dde1e4), [12dedf9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/12dedf9), [9a01fad](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9a01fad), [0d55e85](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0d55e85), [66633bf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/66633bf), [7c46a10](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7c46a10), [960b21a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/960b21a), [7bf7531](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7bf7531), [3b7c2ba](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3b7c2ba), [4769b0c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4769b0c), [2103b9c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2103b9c)
  - Pull requests: [PR #96](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/96) — Rebase and Squash from `SCRUM-106-frontend-ux-optimization` to `dev`

- **Next Steps**
  - Write unit tests for parser geolocation to ensure accurate location data parsing and validation.
  - Improve the map design by enhancing its layout, markers, and visual appearance.
  - Test map functionality and responsiveness to ensure a smooth and user-friendly experience.

#### Gavin O'Connor - "I worked on designing the user location feature for the map, this included creating the premission request flow, implementing browser device geolocation, and ensuring privacy for our users."

- **[SCRUM-8](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-8) — Design the permission-request flow (prompt copy, timing, fallback UI if denied), the visual treatment of the user's location on the map (e.g., a distinct "you are here" marker/pulse), and the "near me" experience.**
  - Branch: [SCRUM-8-design-the-permission-request-flow](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-8-design-the-permission-request-flow)
  - Commits: [51bc78c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/51bc78c), [ad598af](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ad598af), [a192439](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a192439)
  - Pull requests: [#69](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/69) — Rebased and squashed into `map`

- **[SCRUM-11](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-11) — Implement browser/device geolocation capture (Geolocation API or platform equivalent), request permission per the design spec, center/pan the map to the user's coordinates, render the "you are here" marker, and handle fallback UX when permission is denied**
  - Branch: [SCRUM-11-implement-browser-device-geolocation](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-11-implement-browser-device-geolocation)
  - Commits: [bc3dc72](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bc3dc72), [b3fae93](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b3fae93), [b961b77](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b961b77), [c488bc9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c488bc9), [9a56fdd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9a56fdd)
  - Pull requests: [#75](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/75) — Rebased and squashed into `map`

- **[SCRUM-15](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-15) — Ensure user location data is handled per privacy requirements: decide whether/how location is persisted, add appropriate consent tracking, and confirm the location payload flows securely from client.**
  - Branch: [SCRUM-15-ensure-user-location-data-maintained](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-15-ensure-user-location-data-maintained)
  - Commits: [507bcda](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/507bcda), [290e4e0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/290e4e0)
  - Pull requests: [#82](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/82) — Rebased and squashed into `map`

- **[SCRUM-17](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-17) — Write unit tests covering: frontend user location handling and optimize map features.**
  - Branch: [SCRUM-17-write-map-unit-tests](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-17-write-map-unit-tests)
  - Commits: [56eb7d2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/56eb7d2), [5b1af6e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5b1af6e), [556ba92](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/556ba92), [2e6cfca](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2e6cfca)
  - Pull requests: [#93](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/93) — Rebased and squashed into `map`

- **Next Steps**
  - Make sure all documentation is up to date.
  - Make sure our authentication is secure.

**Aayush Raj Sah — "Built the map viewport and clustering event endpoint, deployed the backend to Azure, designed the messages database schema, developed the frontend group chat interface, and set up the CI/CD pipeline."**

- **[SCRUM-23](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-23) — Build Endpoint for Event Query**
  - Branch: [SCRUM-23-build-endpoint-for-event-query](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-23-build-endpoint-for-event-query)
  - Commits: [18d9670](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/18d9670), [944d308](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/944d308), [7d87ccc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7d87ccc), [4ece0b0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4ece0b0), [8a496a9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8a496a9), [73462a8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/73462a8), [33e2298](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/33e2298), [96a9e1f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/96a9e1f), [ce1cd67](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ce1cd67), [30e1fba](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/30e1fba)
  - Pull requests: [PR #77](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/77) — Rebase and Squash from `SCRUM-23-build-endpoint-for-event-query` to `map`

- **[SCRUM-93](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-93) — Deploy the Backend to Azure**
  - Branch: [SCRUM-93-deploy-the-back-end-to-azure](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-93-deploy-the-back-end-to-azure)
  - Commits: [df63574](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/df63574), [acf90a3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/acf90a3), [c80ce83](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c80ce83), [69e4181](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/69e4181), [d86a404](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d86a404)
  - Pull requests: [PR #85](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/85) — Rebase and Squash from `SCRUM-93-deploy-the-back-end-to-azure` to `dev`

- **[SCRUM-99](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-99) — Messages Database Schema**
  - Branch: [SCRUM-99-messages-database-schema](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-99-messages-database-schema)
  - Commits: [97c6216](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/97c6216), [2435e59](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2435e59)
  - Pull requests: [PR #70](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/70) — Rebase and Squash from `SCRUM-99-messages-database-schema` to `circle-messages`

- **[SCRUM-102](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-102) — Develop Frontend Chat Interface**
  - Branch: [SCRUM-102-develop-frontend-chat-interface](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-102-develop-frontend-chat-interface)
  - Commits: [7fc726b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7fc726b), [bd63c43](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bd63c43), [ba71304](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ba71304), [d99a09b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d99a09b), [21b4782](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/21b4782), [cce97a7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cce97a7), [31653c9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/31653c9), [4399868](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4399868), [cc72c76](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cc72c76)
  - Pull requests: [PR #91](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/91) — Rebase and Squash from `SCRUM-102-develop-frontend-chat-interface` to `circle-messages`

- **[SCRUM-105](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-105) — CI/CD Pipeline**
  - Branch: [SCRUM-105-CI-CD-pipeline](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/SCRUM-105-CI-CD-pipeline)
  - Commits: [7fb1bb2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7fb1bb2), [7771428](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7771428), [22ee31b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/22ee31b)
  - Pull requests: [PR #95](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/95) — Rebase and Squash from `SCRUM-105-CI-CD-pipeline` to `dev`

- **Next Steps**
  - Load test the backend to see how it handles more users
  - Improve how the backend scales on Azure
  - Deploy more existing services through the CI/CD pipeline and fully automate the deployment process
  - Add more tests and fix bugs


#### Lincoln Trujillo — "Finished all microservices related to the scraper and deployed the project to Kubernetes." 

- **[SCRUM-94](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-94) — Deploy the project microservices to Kubernetics.** 
  - Branch: [SCRUM-94-deploy-the-project-microservices-to-kubernetes](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-59-implement-retry-logic) 
  - Commits: [f7ecb5d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f7ecb5d0247f911b6cd4959e694b504715dd2cb2), [7c3f3b1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7c3f3b119901a4947800e36b2ade20ab3816c26f), [28306f1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/28306f1a352eed1f9214a887f5c2974c02665c39), [5bcf667](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5bcf6677341d770eb6c31f747ff53002fcc66fad), [cbfd67a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cbfd67aa6cd6d05f19e76c06f7f7eb81eed673fd) 
  - Pull requests: [#94](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/94) — Rebased and squashed into `deployment` 

- **[SCRUM-95](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-95) — Check for duplicate events and authorization before sending them to the backend.** 
  - Branch: [SCRUM-95-check-dupe-and-auth](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-60-connect-fetcher-backend) 
  - Commits: [4adff24](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4adff24e13fc9e6272ed207cf42e8917b09dbe1a), [0b55249](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0b552492735d806b18bf6fea3f445320ffbd9c7f), [cd6619f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cd6619f6c23eddf7f9e32c73783feca7a10b0af4), [9d74ee4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9d74ee4e3e46b82b6d5024572437f3813cd85f8f), [8f67922](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8f67922be44c9810cf814018c961c63bb9d09de8) 
  - Pull requests: [#79](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/79) — Rebased and squashed into `scraper` 

- **[SCRUM-96](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-96) — Add Websites.** 
  - Branch: [SCRUM-96-add-websites](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-96-add-websites) 
  - Commits: [db41ff1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/db41ff130c634ee36da0d0cf857060fcf4a5a31e), [af99be6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/af99be65683fdbd3c371e407650d38a1cf2e0879), [37ff192](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/37ff192bf1c58522011cc7a225ac1e4e7eca0a91), [ac40792](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ac40792b9ae92e3ea31b2147c5a7997f13897101), [f0e7da2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f0e7da294239b83a84a4ff75773abeaf9b43b465), [0f123e9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0f123e913d143886c7e9c8e44972eb3d60f4ac1a), [f4f9ae6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f4f9ae6d74a327783b288e7f6e1f8308d661fa12),[a346207](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a346207d962a6e7a7981115ccf53b209b9f4561b) 
  - Pull requests: [#73](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/73) — Rebased and squashed into `scraper` 

- **[SCRUM-97](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-97) — Add a /bot page to the frontend to disclose scraper behavior.** 
  - Branch: [SCRUM-97-added-bot-page](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-97-added-bot-page) 
  - Commits: [f09e0cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f09e0cbf9cfdf1d7a288aa4691e62ff76373fa60), [62ebae1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/62ebae1eeeb032a3e5f9742f4841fee6f11e968f), [a26e3b8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a26e3b81e0842fceadc04a0d355d68bbfa961e9f), [19e5d72](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/19e5d7292606defbd370991e3233be7087c8147d), [46c98e9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/46c98e9e26e9adcf5d21bbc36a16a3f0cf25b16c) 
  - Pull requests: [#81](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/81) - Rebased and squashed into `webpage` 

- **Next Steps**
  - Add more sites
  - Add an automatic end date for org hub events

#### Samyog Shrestha — "Built real-time group messaging service with authentication, message history, and unread tracking. Deployed the messaging service to Azure, the React app to Vercel, and created the Sociable landing page."

- **[SCRUM-98](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-98) — Set up chat infrastructure**
  - Branch: [SCRUM-98-set-up-comms-infrastructer](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-98-set-up-comms-infrastructer)
  - Commits: [7db5394](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7db539486b7807c9893a719433391e73b8969e17), [ff04b61](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ff04b61c82ec2c1a2d20f6e9d74509729dce09d5), [df8a18d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/df8a18d85531c70ae194ca8120f4d4573ce7c64f), [01273c1](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/01273c196007faa5ba881f7bbe3a5088469ed72e), [477f028](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/477f0288c78e94310d4a742275bb84f8462ec318), [10a8b2c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/10a8b2ce901331860d469a8204d07997f34fc863), [2b55b08](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2b55b082ed67b2c924b15b6403785066e60ecf0f)
  - Pull requests: [PR #71](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/71) — Rebased and squashed into `circle-messages`

- **[SCRUM-100](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-100) — Implement channel subscriptions**
  - Branch: [SCRUM-100-implement-channel-subscription](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-100-implement-channel-subscription)
  - Commits: [cb5a8a9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cb5a8a9ff06e4a330e9219843a7ffedd82ca9baf), [8d9112a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8d9112a230135bbc7434f7d8011a42c1e6e70aa2), [96191f8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/96191f8f812dc093e397fb713101b04c364f3324), [c49ca93](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c49ca9397cf14d79dba5cd94dd8584e5ef38af2b), [8873854](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/887385425679322e11246bbf17d0ca4dd73aa960), [73f6b86](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/73f6b86ef664bc54a1ddcdeb961766325a3b6d46), [18d3671](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/18d367103f97f625d069ce5252d6df9534f04cdc), [279d1ea](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/279d1eaf4a98f0f93c49153c0f237526935979d7), [ddaeb3b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ddaeb3b1a985871a87bcbe980363f1b941f3d03c), [35a941b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/35a941bd705c3dd5e6dfb234844fb3875a7e9500), [3bfa036](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3bfa03670de92e73d15c91e3b2fb8cfb70a85b2c), [28bcb1c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/28bcb1c645048e7315996b4d4ff782918415ba1c), [c14dacc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/c14dacc32eb4440f732480d7d1e483ad741b9198), [cc6c11f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cc6c11fb7442b827aed7c90a248a83b643c320f4), [ad588e8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ad588e806de37432a6d21120b69db88235deb252), [22d3f66](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/22d3f66194d1c061fba894dfde14df0f5c1dbaf2), [3db0f6f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3db0f6f3e961d9d897b4b1bb80ef08b53654bcb1), [0de6895](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0de6895da8b79f3a6398bbc2db4b976166040790), [05511f9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/05511f9503600c31feb8d9fd4983057f4e3caf7a), [6324deb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6324deb9e2aa58434ef83375994b6823790a989e), [f65d95e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f65d95eb68fae76c1ca90707265eab803081b571)
  - Pull requests: [PR #76](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/76) — Rebased and squashed into `circle-messages`

- **[SCRUM-101](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-101) — Implement messaging APIs, real-time communication, and scalability**
  - Branch: [SCRUM-101-messaging-microservice](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-101-messaging-microservice)
  - Commits: [dc1acf6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/dc1acf628f39cadffa926881cb5a66bbc533ad5a), [7f866f7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7f866f7ed2fb8c973d682af3ac38a9080107850b), [f1a81ba](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f1a81ba5e3291c1b3375cd652c817f2ac5933a6e), [33f8952](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/33f895214a46ebce7ccf2d618e4d8761876a164a), [cf720c8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/cf720c8e48f583ed30b8622a77d0cf1ae08327b1), [d112bef](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d112befd73bb57852f852687d19e2686afda9fb5), [d036167](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/d03616733afd6ea38a4d8239ff58b1f5110cef7f), [952a38e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/952a38e554368479c282322d542cf0bbc4749a83), [0b68e3d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0b68e3d3cf46b7f0d5d50d5da1a3a60fe8eb569f), [2ece238](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2ece238b07ce34b102e976e81340bbc8ff084a24), [05f2a9d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/05f2a9dad0308308f82df22163b0fd2dd3fcc95a), [f0b18df](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f0b18df692f9a095ad10d4cb225c3f04b717f278), [5367347](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/53673478863823a442bc5b807d6e0a8f307662d3), [4855cf4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4855cf4f1ccc98f16d4bebbf389393d31b3e4980), [fb7a014](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/fb7a014be542d3936673da38be8aa1ee9539a50f), [77416d0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/77416d0c928ec2696dfa727e5657d49b9eef87d6), [5ca2b57](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/5ca2b57a21d72688e9ee19881808bedd4660a8b5), [b2eba99](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b2eba997762ea227d1127012e74af08c7047d680), [f5660c3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f5660c347359ab52ff0ca054275e4dd00ab55c13), [741f271](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/741f271381f093879936f71f1790aa4397d7fd5b), [b6deaaf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b6deaaf670226e6b23a256bd1e0692470b06fa5e)
  - Pull requests: [PR #83](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/83) — Rebased and squashed into `circle-messages`

- **[SCRUM-103](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-103) — Deploy the messaging microservice to Azure**
  - Branch: [SCRUM-103-deploy-messaging-microservice](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-103-deploy-messaging-microservice)
  - Commits: [afc8246](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/afc824646854a5d2d83baf2b6df9385be556ff79), [4699c59](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/4699c59cdedf29fa40acb4685b512ec8b1df273b), [0ada5f7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0ada5f71786bd728f4f7f1a886f9df8804af3a0a)
  - Pull requests: [PR #88](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/88) — Rebased and squashed into `circle-messages`

- **[SCRUM-92](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-92) — Deploy the front end to Vercel**
  - Branch: [SCRUM-92-deploy-vercel-front-end](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-92-deploy-vercel-front-end)
  - Commits: [e8a0ed6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e8a0ed64f10c3144fe1d862254f79cf47253c602), [ce3c95f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ce3c95f4952f50891b3c839dc9c4f4af119f6941), [69b9edb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/69b9edbbbad227ab663eb94cd4f60cb1e3470d04), [8026a55](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8026a555769b6b01487c365708562aeca6b0b21e), [07315a9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/07315a996937f81c0b67690e91b52e1c154a7af6), [7e2aca6](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7e2aca6c19998043781eb6771e6edcb041330633), [2ba96b5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2ba96b5a361cc5beb0ff061da28318f7f7e057e8), [2cab247](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2cab2479dc0c62b96036fe903c93d83c7fe87e31), [14e02ee](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/14e02eeec4ccb52cfabfeb0e5b8abf49e877bbeb), [9bd4e7d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9bd4e7da65efa94af330c9e739cdfa596d878b83)
  - Pull requests: [PR #86](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/86) — Rebased and squashed into `dev`

- **[SCRUM-104](https://cs3398-wookies-f26.atlassian.net/jira/software/projects/SCRUM/boards/1/timeline?selectedIssue=SCRUM-104) — Create and deploy the Sociable landing page**
  - Branch: [SCRUM-104-landing-page](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-104-landing-page)
  - Commits: [54f4336](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/54f4336e67f5e0ef64bd6a1e4892832d68903e22), [fa5cf79](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/fa5cf79352d9aef53f8d23f86c8b6a7e7b746921), [24d4f84](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/24d4f84d2adc53ae3da1b10e8831c570a843105e), [aeb1ad5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/aeb1ad5c7ff000d7c663fc60cfe8b8e8dec41277)
  - Pull requests: [PR #87](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/87) — Rebased and squashed into `dev`

- **Next Steps**
  - Show unread message counts in the Groups tab so users can see which chats have new messages.
  - Reuse one WebSocket connection when switching between chats.
  - Improve authentication between the backend and the messaging service.
  - Add notifications for new group messages.

## Room for Improvement
- Split our monolithic backend into seperate microservices so they can scale independently. 
- Update scraper to read no robots.txt as an automatic no instead of a yes. 
- Add more venue to the parser so we have more events listed.


## Acknowledgements
- The Bobcat Org Hub
- San Marcos Public Library
- Band Is In Town


## Contact/Created By
- **Aayush Raj Sah** — [aayushrajsah1@gmail.com](mailto:aayushrajsah1@gmail.com) · [wmg42@txstate.edu](mailto:wmg42@txstate.edu)
- **Ashis Shrestha** — [shrestha7.np@gmail.com](mailto:shrestha7.np@gmail.com) · [qpe10@txstate.edu](mailto:qpe10@txstate.edu)
- **Gavin O’Connor** — [gavinoconnor826@gmail.com](mailto:gavinoconnor826@gmail.com) · [fmu17@txstate.edu](mailto:fmu17@txstate.edu)
- **Lincoln Trujillo** — [lttrujillo10@gmail.com](mailto:lttrujillo10@gmail.com) · [dgi13@txstate.edu](mailto:dgi13@txstate.edu)
- **Samyog Shrestha** — [shresthasamyog0017@gmail.com](mailto:shresthasamyog0017@gmail.com) · [ytx16@txstate.edu](mailto:ytx16@txstate.edu)