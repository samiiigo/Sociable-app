## 1. Authentication Model

### Signup

1. The user enters an email address and password.
2. The frontend submits the credentials to Supabase Auth.
3. Supabase creates the account and sends a verification email.
4. The existing database signup trigger creates a linked profile.
5. The website displays instructions to verify the email.
6. Email verification is required before the user can access protected features.

Review the existing signup trigger to ensure profile creation errors do not unexpectedly block registration.

### Login

1. The user submits their email and password.
2. Supabase Auth verifies the credentials.
3. Successful authentication establishes a session.
4. The frontend retrieves the user's profile through the Java backend.
5. Failed authentication displays a generic invalid-credentials message.

Configure password requirements, authentication rate limits, and production email delivery during implementation.

### Password Recovery

1. The user requests a password-reset email.
2. The website displays a neutral confirmation regardless of whether the account exists.
3. The user follows the recovery link and chooses a new password through Supabase Auth.

Allowlist the intended development and production redirect URLs.

## 2. Session Management Strategy

### Session Storage

Use one shared Supabase client with:

- `persistSession: true`
- `autoRefreshToken: true`

For the React/Vite MVP, the Supabase client stores the session in browser local storage. This allows valid sessions to survive page reloads and browser restarts.

Browser scripts can access local storage. Avoid rendering untrusted HTML, keep tokens out of logs, and configure an appropriate Content Security Policy for deployment.

### Frontend Session State

React tracks three states:

- Loading the session
- Signed out
- Signed in

Restore the session when the application starts and subscribe to authentication-state changes.

Send the current access token with protected backend requests:

`Authorization: Bearer <access_token>`

Frontend session state controls the interface, but the backend independently verifies every protected request.

### Token Refresh and Expiration

- Proposed access-token lifetime: one hour, configured and verified in Supabase.
- Let the Supabase client manage refresh-token rotation.
- If refresh credentials become invalid or revoked, clear protected UI state and request login.
- Treat temporary network failures as retryable errors.
- An absolute session lifetime or inactivity timeout requires separate configuration or implementation and testing.

### Logout

Use `signOut({ scope: 'local' })` to end the current browser session.

On logout:

- Remove the locally stored session.
- Clear cached profile information and protected UI state.
- Return the user to the signed-out interface.
- Leave sessions on other devices active.

Already-issued access tokens may remain valid until they expire. Immediate server-side token revocation checks are outside this MVP design.

## 3. Backend Authentication and Authorization

Configure Spring Security to verify:

- Token signature
- Expected issuer
- Expected audience
- Expiration

Use the selected Supabase project's signing configuration.

Obtain the user's UUID from the verified token's `sub` claim. A user ID supplied in a request body is not proof of identity or ownership.

Return:

- `401 Unauthorized` for missing or invalid authentication.
- `403 Forbidden` when an authenticated user lacks permission.


### Database Access

The existing Java backend connects directly as `postgres`. This connection does not automatically carry the frontend user's identity or enforce owner-based Supabase RLS.

The backend must enforce ownership checks. Provision a restricted application database role for deployment.

Keep RLS enabled with appropriate policies for tables exposed through Supabase's Data API.

Restrict backend CORS to intended frontend origins. CORS does not replace authentication or authorization.

## 4. User Profile Data Schema

Retain the existing `public.profiles` structure, subject to verifying the current migration:

| Column | PostgreSQL Type and Constraints | Purpose |
| --- | --- | --- |
| `id` | UUID primary key referencing `auth.users(id)`, `ON DELETE CASCADE` | Links the profile to its account |
| `username` | TEXT UNIQUE, nullable | Public handle |
| `full_name` | TEXT, nullable | Optional display information |
| `avatar_url` | TEXT, nullable | Optional avatar reference |
| `bio` | TEXT, nullable | Optional introduction |
| `interests` | TEXT[], nullable | User interests |
| `joined_at` | TIMESTAMPTZ, DEFAULT NOW() | Profile creation timestamp |


### Profile Privacy

Return only explicitly approved fields when displaying another user's profile.

Do not expose:

- Account email
- Authentication tokens
- Private authentication metadata








    

