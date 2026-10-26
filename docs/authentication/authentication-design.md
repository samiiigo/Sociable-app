# Sociable authentication

Implementation and validation status: October 26, 2026.

## Architecture

React calls Spring Boot, which calls Supabase Auth. Spring stores Supabase access and refresh tokens in a server-side `AuthSession`. The browser authenticates to Spring using a `JSESSIONID` cookie, not a bearer token or a Supabase session stored in local storage.

The user flow is **signup → email verification → explicit login → protected app → logout**. Email confirmation alone does not establish a Spring session.

Key files:

- [Frontend authentication requests](../../app/src/services/authService.js)
- [Route guard](../../app/src/components/auth/RequireAuth.jsx)
- [Session notifications](../../app/src/lib/authSession.js)
- [Authentication controller](../../services/backend/src/main/java/com/sociable/controller/AuthController.java)
- [Authentication service](../../services/backend/src/main/java/com/sociable/service/AuthService.java)
- [Supabase client](../../services/backend/src/main/java/com/sociable/service/SupabaseAuthClient.java)
- [Security configuration](../../services/backend/src/main/java/com/sociable/config/SecurityConfig.java)
- [Session expiry filter](../../services/backend/src/main/java/com/sociable/config/SessionExpiryFilter.java)

## Signup and validation

React collects first name, last name, email, password, and confirmation. It submits only `firstName`, `lastName`, `email`, and `password`.

| Field | Backend requirement | Frontend behavior |
| --- | --- | --- |
| Email | Nonblank, valid email format, maximum 254 characters | Required email input and length limit |
| Password | Nonblank, 8–128 characters | Required, length limits, rejects all-whitespace values |
| First and last name | Each nonblank, maximum 100 characters | Required, length limits, rejects all-whitespace names |
| Password confirmation | Not submitted | Must match password |

Names and email are trimmed before forwarding to Supabase. Passwords are preserved exactly. Browser validation provides feedback; Java independently enforces the API contract. Supabase also applies its password policy. Local configuration requires eight characters; hosted policy must be configured separately.

Registration sends separate `first_name` and `last_name` metadata. The database signup trigger creates a linked profile. React displays a neutral registration message and clears password state; registration does not log the user in.

`GlobalExceptionHandler` returns combined validation messages. React currently displays form-level alerts, rather than structured field-by-field backend errors. Signup and login include password visibility controls.

## Email verification and resend

### Hosted default-email flow

Spring supplies `redirect_to` from `app.auth-confirmation-url` when requesting signup. The default Supabase email verifies the account through Supabase, then returns to `/auth/verified`.

[EmailVerifiedPage](../../app/src/components/auth/EmailVerifiedPage.jsx) reads error or signup-result parameters, remembers only an informational category, and replaces the URL to remove its query and fragment. Supabase may return tokens in the fragment; this page does not persist or use them to establish a Spring session. The user must log in separately.

URL parameters are not trusted proof of authentication. A direct visit or reload after cleanup displays a neutral message, and manipulating this page cannot unlock protected routes. With Confirm Email enabled, Supabase enforces email confirmation during password login. Existing emails retain their original destination after configuration changes.

### Retained custom-template alternative

[ConfirmEmailPage](../../app/src/components/auth/ConfirmEmailPage.jsx) at `/auth/confirm` expects `token_hash` from a custom template. Clicking its button calls `POST /api/auth/confirm`; Spring verifies with Supabase using type `signup`, discards provider tokens, and creates no Spring session.

The [local email template](../../supabase/templates/confirmation.html) supports this flow. Local template edits do not update hosted templates. During implementation, the shared hosted dashboard required custom SMTP to edit templates, so the hosted flow uses the default email and `/auth/verified` instead.

### Resend

The public `/auth/resend` page calls `POST /api/auth/resend-verification`. Spring calls Supabase `/resend` with type `signup` and the same configured return URL. The success message does not promise delivery or reveal whether an account exists. Submission is disabled while pending and after success; provider rate limits are the actual enforcement.

Hosted default email delivery is restricted to organization-team addresses and has restrictive limits. Configure custom SMTP for general-user delivery. Consult the [current Supabase SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp) before deployment.

## Sessions, CSRF, and authorization

Before each authentication POST, React fetches `GET /api/auth/csrf`, then sends the returned header name/token and the session cookie. Public POST endpoints also require CSRF protection. Login changes the session ID, rotates the CSRF token, saves the security context and `AuthSession`, and returns only `userId` and `email`. Subsequent POSTs obtain a fresh CSRF token.

| API | Access |
| --- | --- |
| `GET /api/auth/csrf` | Public |
| `POST /api/auth/register` | Public, CSRF required |
| `POST /api/auth/login` | Public, CSRF required |
| `POST /api/auth/confirm` | Public, CSRF required |
| `POST /api/auth/resend-verification` | Public, CSRF required |
| `GET /api/auth/me` | Authenticated |
| `POST /api/auth/logout` | Authenticated, CSRF required |
| `GET /api/events`, `GET /api/events/*` | Authenticated |
| `POST /api/events` | Authenticated, CSRF required |
| Unmatched application requests | Denied |

Spring permits error dispatches. Missing/invalid authentication normally returns 401; CSRF failures return 403 and can occur before authentication checks. Security-filter errors can have empty bodies; the frontend handles this.

`RequireAuth` checks `/api/auth/me` before mounting the app shell. A valid response permits access, 401 redirects to login, and network/server failures display a retry screen. Events, map, groups, profile, and settings are protected. Login, signup, verification, and resend routes remain public.

Spring relies on its stored session and Supabase responses, not arbitrary JWTs supplied by the browser. The expiry filter checks that the stored user UUID matches the Spring principal. It refreshes expired access tokens server-side. Invalid refresh credentials end the session; temporary provider failures remain retryable.

Spring's configured inactivity timeout is 30 minutes; requests may renew activity. Access-token expiry is separate, and no absolute session lifetime is implemented. Cookies are HttpOnly, SameSite=Lax, with cookie-only tracking. HTTPS deployment must also configure Secure cookies and proxy handling. Default servlet sessions are server-local; restarts and multi-instance deployment require an explicit session-storage strategy.

### Logout and open tabs

Spring invalidates its session, clears its security context/cookie, and attempts Supabase logout with `scope=local`. Local logout can complete even if provider revocation cannot be confirmed; the backend logs that condition. Already-issued provider access tokens may remain valid until expiry.

After success, React aborts the outstanding event request, clears local profile/event/search-history caches, notifies tabs, and returns to login. This does not delete database records or clear theme settings.

The current tab receives a window event; other same-origin tabs receive a storage event. Guards also recheck on focus and visibility changes. Event API responses with 401 trigger session-ended handling. Network failures are not treated as proof of logout.

An untouched page cannot detect the exact moment of server expiration. Rechecking hides and remounts the app shell, potentially resetting temporary filters.

## Development and deployment configuration

Current development runs React and Spring locally against the shared hosted Supabase project.

| Setting | Intended value |
| --- | --- |
| Vite frontend | `http://localhost:3000`, strict port |
| Spring backend | `http://localhost:8080` |
| Vite `/api` proxy | `http://localhost:8080` |
| `app.frontend-origin` | `http://localhost:3000` |
| `app.auth-confirmation-url` | `http://localhost:3000/auth/verified` |
| Hosted Site URL | `http://localhost:3000` |
| Hosted allowed redirect | `http://localhost:3000/auth/verified` |

Use the selected project's Auth URL/publishable key and matching PostgreSQL configuration. Keep secrets out of source control, frontend bundles, logs, and documentation.

Important: [application.properties](../../services/backend/src/main/resources/application.properties) explicitly imports `application-local.properties` when present. Despite its name, that file can therefore affect settings without activating a `local` profile. Check effective settings when changing environments.

Local Supabase is an alternative environment with independent settings and templates. Its template currently targets `/auth/confirm`; align its Site URL and redirects with the actual frontend port before retesting locally. Local email is captured in the configured test inbox at port 54324, not delivered to real inboxes.

For deployment, replace localhost with the deployed HTTPS frontend, configure appropriate API routing, cookies/CORS, session storage, and email delivery. Shared hosted configuration changes affect teammates. CORS is not authorization.

## Profiles

The user's SQL inspection results confirmed separate nullable `first_name` and `last_name` text columns and a matching `handle_new_user()` function in both local and hosted databases. Other fields are `id`, `username`, `avatar_url`, `bio`, `interests`, and `joined_at`.

The frontend profile menu/editor still use local demo-profile storage and `full_name` presentation fields. They are not connected to the authenticated user's database profile. `/api/auth/me` returns identity, not a full profile. Profile persistence is separate work.

The Java database connection does not automatically carry the caller's identity into Supabase RLS. Owner-specific operations require backend ownership checks. Review hosted Data API grants/RLS independently; Spring protection does not prove alternate database access paths are restricted. Event creation currently requires authentication without a finer role/ownership policy.

## Validation status

### Completed

- Executed Maven suite: **91 tests passed**, zero failures/errors: 58 authentication-service, 13 verification/resend-service, 6 event-service, and 14 event-controller tests.
- Executed **10 frontend API tests**, all passed, covering CSRF preparation, cookie forwarding, resend payloads, rate-limit messages, session failures, logout responses, and password preservation. HTTP requests were mocked; no real emails were sent.
- New verification/resend service tests check successful forwarding, rejected/expired-token provider responses, rate limits, and retryable provider outages using mocks.
- User reported the final `npm run build` passed.
- User reported successful signup/verification return flow, login, protected-route access, logout, and the cross-tab logout exercise.
- User reported the full unconfirmed-account/resend exercise passed: login was rejected before verification, protected routes redirected to login, a resend email arrived, its link returned to `/auth/verified`, and login succeeded afterward.
- User reported the used-link exercise passed: reopening a consumed verification link displayed an error, did not establish a Spring session, and did not prevent subsequent normal login with the confirmed account.
- User reported the offline/retry exercise passed: the session check displayed a retry screen while offline, and restoring connectivity allowed access without another login while the session remained valid.
- Event-controller tests cover authenticated event behavior, anonymous GET/POST rejection, and authenticated POST rejection without CSRF.

### Remaining checks and limitations

- A real expired-unused-link round trip and actual hosted rate-limit enforcement remain untested. Their error handling has mock-based coverage; used-link behavior and offline/retry recovery have been manually verified.
- Add controller-level coverage for confirmation/resend and automated browser coverage for session flows; service/API-helper tests do not replace those checks.
- Server validation is enforced, but field-by-field server feedback is not implemented in React.
- Password recovery and social login are outside this implementation.

Final validation commands: `mvn test` from `services/backend`; `npm run build` from `app`.

Additional frontend API tests: `node --test tests/authService.test.js` from `app`. See [frontend API tests](../../app/tests/authService.test.js) and [verification/resend service tests](../../services/backend/src/test/java/com/sociable/service/AuthVerificationServiceTest.java).
