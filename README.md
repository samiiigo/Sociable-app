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
| Technology | Version |
|---|---|
| httpx | 0.27.0 (with [http2] extra) |
| playwright | 1.45.0 |
| Beautifulsoup4 | 4.12.3 |
| aio-pika | 9.4.1 |
| azure-storage-blob | 12.20.0 |
| aiohttp | 3.9.5 |
| pydantic | 2.8.2 |
| pydantic-settings | 2.3.4 |
| structlog | 24.2.0 |
| tenacity | 8.5.0 |
| uvloop | 0.19.0 (Linux/macOS only) |
| Pyyaml | 6.0.1 |

### Parser
|Technology|Version |
|---|---|
|Python|3.11.3|
|Beautiful Soup|4.12.3|
|pytest	|8.3.4|
|Python standard library (json, re, datetime, urllib.parse, dataclasses)|	Included with Python|

### Frontend
|Technology|Version |
|---|---|
|React|19.3.0|
|Vite|v6.4.3|
|Tailwind CSS|4.3.3|

### Backend
|Technology|Version |
|---|---|
|JDK|21|
|Spring Boot|3.3.4|
|Hibernate ORM|6.5.3.Final|
|PostgreSQL|17.6|
|Lombok|1.18.34|
|Apache Maven|3.9.16|


### Datebase
|Technology|Version |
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
- supabase start
- cd services/backend
- mvn spring-boot:run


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
  - Pull requests: [PR #1](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/1) - merged into 'main'

- **[SCRUM-20](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-20) — Instantiate the Supabase cloud project and set up automated database migrations for schema deployment**
  - Branch: [SCRUM-20-instantiate-the-supabase-cloud](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-20-instantiate-the-supabase-cloud)
  - Commits: [3f1fe17](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3f1fe17e2094c3dd3e3ebf4999f8e28fa3178ec6), [1943ade](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1943ade6c11ec259591ad8a66d1f179478b9f283)
  - Pull requests: [PR #1](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/1) - merged into 'main'

- **[SCRUM-21](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-21) — Integrate the web scraper microservice to push scraped social event data directly into Supabase**
  - Branch: [SCRUM-21-integrate-the-web-scraper](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-21-integrate-the-web-scraper)
  - Commits: [1187d93](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1187d932bb324da07750684f74008ce2e95ba13d),[13d23ca](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/13d23cadc5d7ff21e4ae238060b2595ea7028afc)
  - Pull requests: [PR #1](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/1) - merged into 'main'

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
  - Pull requests: [#3](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/3) — Merged into feature/SCRUM-18-backend

- **[SCRUM-70](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-70) — Add request DTO with input validation and global exception handling**
  - Branch: [SCRUM-70-implement-error-handling](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-70-implement-error-handling)
  - Commits: [7da85d9](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7da85d9), [337cafe](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/337cafe), [324fe15](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/324fe15)

- **[SCRUM-71](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-71) — Add unit tests for event retrieval, validation, and error handling; add backend service README**
  - Branch: [SCRUM-71-unit-testing](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-71-unit-testing)
  - Commits: [612b0c7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/612b0c7), [e14e7eb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e14e7eb)
  - Pull requests: [#10](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/10) — Merged into feature/SCRUM-18-backend

#### Lincoln Trujillo — "Designed and implemented a webscraper fetcher and scheduler that is scalable and dynamically creates jobs as necessitated by the scheduled website. Utilizes Microsoft Azure and RabbitMQ."

- **[SCRUM-56](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-56) — Design the scraper's architecture: site configuration, job queuing/scheduling for horizontal scaling, raw-output contract for parser, retry/backoff error-handling strategy, and onboarding new sites**
  - Branch: [feature/SCRUM-56-architecture](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-56-architecture)
  - Commits: [7c9d978](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7c9d978), [398bb4c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/398bb4c), [2037478](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2037478), [1584b64](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1584b64), [3dd7418](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3dd7418), [862c3b0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/862c3b0), [13a4d1d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/13a4d1d), [24c1912](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/24c1912), [7a38e4e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7a38e4e), [e37ebc8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e37ebc8)
  - Pull requests: [#5](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/5) — Merged into User Story Branch (SCRUM 55)

- **[SCRUM-57](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-57) — Build core scraper service worker to consume queue jobs, fetch pages with rate limiting and headers, and persist raw content**
  - Branch: [feature/SCRUM-57-BuildTheCoreScraperService](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-57-BuildTheCoreScraperService)
  - Commits: [a78a559](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a78a559), [9725ee0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9725ee0), [e4e90e7](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e4e90e7), [b197251](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/b197251), [71d1a0e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/71d1a0e), [7c9d978](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7c9d978), [398bb4c](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/398bb4c), [2037478](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2037478), [1584b64](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1584b64), [3dd7418](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3dd7418)
  - Pull requests: [#4](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/4) — Merged into User Story Branch (SCRUM 55), [#13](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/13) - Merged into dev

- **[SCRUM-58](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-58) — Implement config-driven scheduling mechanism for defining site targets, request frequency, and request rules**
  - Branch: [feature/SCRUM-58-defineAndScheduleTargets](https://bitbucket.org/cs3398-wookies-f26/%7B5ee16a96-4204-4815-952b-07bf65b7fe11%7D/branch/feature/SCRUM-58-defineAndScheduleTargets)
  - Commits: [862c3b0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/862c3b0), [13a4d1d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/13a4d1d), [02716fd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/02716fd), [7160f2b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7160f2b), [e5044f4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e5044f4), [945c5cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/945c5cb), [ca4b83e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ca4b83e)
  - Pull requests: [#7](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/7) — Merged into User Story Branch (SCRUM 55), [#13](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/13) — Merged into dev

- **[SCRUM-72](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-72) — (Research) Configure Microsoft Azure environment with student subscription**
  - *Note: Setup completed directly on Azure portal and coordinated with CS Help Desk, ITAC, and Central Systems Operations*

- **[SCRUM-73](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-73) — Update fetcher service to support dynamic job spawning for pages listing multiple sub-events**
  - Branch: [feature/SCRUM-73-fetcherMultipleLinks](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/feature/SCRUM-73-fetcherMultipleLinks)
  - Commits: [24c1912](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/24c1912), [02716fd](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/02716fd), [7a38e4e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7a38e4e), [e37ebc8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e37ebc8), [27c0461](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/27c0461), [7160f2b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/7160f2b), [e5044f4](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e5044f4), [945c5cb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/945c5cb), [ca4b83e](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/ca4b83e), [3a36281](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/3a36281)
  - Pull requests: [#13](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/13) — Merged into dev

#### Samyog Shrestha — "Designed and implemented the core Sociable frontend, including the home page, responsive layouts, event search, settings and theme functionality, and a customizable profile and account interface."

- **[SCRUM-62](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-62) — Design Home Page UI**
  - Branch: [SCRUM-62-design-home-page-ui](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-62-design-home-page-ui)
  - Commits: [8289fac](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/8289fac), [bde7222](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/bde7222), [25efb26](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/25efb26), [9ed7bd0](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9ed7bd0), [a7aed8b](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a7aed8b), [a5885b8](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a5885b8)

- **[SCRUM-63](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-63) — Implement Home Page Components**
  - Branch: [SCRUM-63-implement-home-page-components](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-63-implement-home-page-components)
  - Commits: [905fabb](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/905fabb), [941e252](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/941e252), [04b21c3](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/04b21c3), [026af22](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/026af22), [550bbf2](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/550bbf2), [08afc55](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/08afc55), [1606553](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/1606553), [f7db82d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/f7db82d), [a99ce8f](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a99ce8f)
  - Pull requests: [PR #2](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/2) — merged into 'main'

- **[SCRUM-38](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-38) — Define Profile Fields**
  - Branch: [SCRUM-38-define-profile-fields](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-38-define-profile-fields)
  - Commits: [e86eb3d](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/e86eb3d), [505c4e5](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/505c4e5)

- **[SCRUM-39](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-39) — Create Profile View and Edit Layout**
  - Branch: [SCRUM-39-create-profile-view-layout](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-39-create-profile-view-layout)
  - Commits: [6678920](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/6678920)

- **[SCRUM-50](https://cs3398-wookies-f26.atlassian.net/browse/SCRUM-50) — Design the React Profile-Editing Interface**
  - Branch: [SCRUM-50-profile-editing-interface](https://bitbucket.org/cs3398-wookies-f26/sociable/branch/SCRUM-50-profile-editing-interface)
  - Commits: [a2a9dcf](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/a2a9dcf), [90e37dc](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/90e37dc), [2f95e80](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/2f95e80), [9168f4a](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/9168f4a), [0bd9806](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/0bd9806), [53f8117](https://bitbucket.org/cs3398-wookies-f26/sociable/commits/53f8117)
  - Pull requests: [PR #11](https://bitbucket.org/cs3398-wookies-f26/sociable/pull-requests/11) — merged into 'dev'


## Next Steps (for Sprint 2)
### As a team we will:
- Finish integrating the microservices (fetcher, parser, database, frontend, and backend) 
- Inject the data obtained from the fetcher and parser into the database
- Complete User authentication 
- Implement user profiles
- Begin development of our map feature

## Room for Improvement
Currently unfinished so nothing to "improve" on.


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