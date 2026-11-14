# User location: capture, display, and privacy plan

## Scope by scrum

| Scrum | Scope | Boundary |
| --- | --- | --- |
| **8 — Request-flow README** | Document permission timing, explanation copy, UI states, map behavior, and fallback UX. | Design documented below; implementation belongs to Scrum 11. |
| **11 — Current: capture and display** | Request browser location permission per the design, center/pan the map, render the user's marker, and handle permission denial and other failures. | Frontend only; temporary coordinates and permission-flow state. No location payload is sent to Sociable services. |
| **15 — Next: privacy and nearby-events integration** | Decide whether/how location is persisted, define appropriate consent tracking, and implement or verify secure location delivery from the client to the nearby-events microservice. | Persistence, consent-record design, and service contract are pending decisions. Do not implement this work as part of Scrum 11. |
| **17 — Frontend unit tests** | Write frontend unit tests for location capture, map behavior, lifecycle, and agreed privacy behavior. | New frontend unit-test authoring belongs here. Service and deployment verification remain in Scrum 15. |

Event locations, event pins, and event selection on the map belong to a separate user story owned by a teammate. Event filtering, results panels, and changes to the Events screen are outside these scrums unless separately agreed. Scrum 15 covers the location payload flow; it does not implicitly include a nearby-events UI.

## Current starting point

- The `/map` route uses Leaflet, opens on San Marcos, and has a Reset view button. It has no user marker yet ([MapView](../../app/src/components/map/MapView.jsx)).
- The map route is inside the authenticated app ([App](../../app/src/App.jsx)). Showing a local user marker requires no new backend authentication rule or endpoint.
- Scrum 11 needs no profile location attribute: the user's coordinates remain temporarily in frontend memory. Scrum 15 must document its persistence decision before any storage changes.

## Scrum 8 — Request-flow README

The following design records the request flow from Scrum 8 for implementation in Scrum 11. It does not implement event discovery or change the Events screen. Its consent copy must be reviewed before Scrum 15 enables any location transmission to Sociable services.

### Screen layout and entry point

- On `/map`, keep the current San Marcos map and **Reset view** control. Add a prominent **Use my location** button in the map toolbar. Do not request location on page load, login, or entry to the route.
- Put an inline status/explanation panel directly below the toolbar, where it remains visible without covering the map. Keep the rest of the map layout as it is; do not add a side panel or a results list to this page.
- While the location panel is open, provide a **Hide location panel** toolbar button. When hidden, keep **Show location panel** available in the same place. Hiding only collapses the panel: it preserves the location, marker, consent state, and any pending request. Request results do not reopen the panel or move focus into it while hidden. Showing it again displays the latest state without requesting another fix. **Use my location** opens the explanation again after **Not now** or **Stop using my location**; leaving the map resets panel visibility for the next visit.
- **Browse all events** can open the existing Events screen as a fallback, without passing coordinates or applying a location filter.

### Permission timing, copy, and states

The first click on **Use my location** opens the app's inline explanation. Only the **Continue** action in that explanation calls the browser Geolocation API. Choosing **Not now** closes it. **Try again** after a denial or temporary failure returns to this explanation; **Refresh location** after a grant requests a new fix directly because the user already opted in during this visit. This preserves a clear decision point even if the browser has remembered a previous permission choice.

| State | Visible copy and actions | Map behavior |
| --- | --- | --- |
| Initial | Button: **Use my location**. No browser prompt. | San Marcos default; no user marker. |
| Explanation | **“Show your location on the map?”** Body: **“Sociable will use your current location to center the map and show where you are. We won't save your location. Your browser may ask for permission.”** Actions: **Continue**, **Not now**. | Map stays usable; no request yet. |
| Requesting | **“Finding your location…”** and a progress indicator. Disable duplicate requests; retain **Browse all events**. | Keep current map view; no marker until a valid fix arrives. |
| Granted | **“Showing your location”** with **Recenter**, **Refresh location**, and **Stop using my location** actions. | Center on the fix and show only the user marker. The existing navigation to Events remains available. |
| Denied | **“Location access is off.”** Body: **“You can still explore the map and browse events. To try again, allow location in your browser settings.”** Actions: **Try again**, **Browse all events**. | Keep map pannable at its current view; remove any prior user marker. Do not claim **Try again** will bypass a browser-level denial. |
| Unavailable or insecure page | **“Location isn't available here.”** Body: **“Use a supported browser and a secure connection, or browse all events.”** Action: **Browse all events**. | Map and normal event browsing remain available. |
| Timed out or temporary device error | **“We couldn't find your location.”** Body: **“Check your device's location settings and try again.”** Actions: **Try again**, **Browse all events**. | Keep map usable; clear the loading indicator. |

A stale location result or a callback from an older request must not replace a newer one or restore a marker after the user has stopped using location.

### User marker and map behavior

- Draw one Leaflet marker at the device fix: a 14 px filled accent circle with a 3 px contrasting light ring and a subtle, roughly 36 px translucent pulse. Use the app's existing accent color token; ensure the center remains visible on light and dark tiles. This marker must be visually distinguishable from event markers another story may add later.
- Give the marker the accessible name **“You are here”** and include a non-map status text **“Showing your location”** so the information is available without seeing the map. Announce request success and errors through a polite live region; keep focus on the activated control when the browser prompt closes.
- On first success, pan to the fix at a useful neighborhood zoom (target 14, while respecting map limits). **Recenter** returns to the last in-memory fix without contacting the device. **Refresh location** explicitly requests a new fix. **Reset view** returns to San Marcos but does not erase the marker or silently restart location capture.
- The pulse is decorative only. Under `prefers-reduced-motion: reduce`, show the static circle and ring. The marker never displays raw latitude/longitude as text.
- **Stop using my location** removes the marker, clears the current fix, and restores the initial panel. It cannot revoke browser permission; the UI may explain that browser settings control that permission.

### Definition of done

- The README specifies the entry point, permission timing and copy, success/error states, user marker, and map controls.
- Scrum 11 can implement the documented flow without adding event discovery or service transmission.

## Scrum 11 — Capture and display location

Implement the Scrum 8 design above. New frontend unit tests are reserved for Scrum 17; manual verification and running existing checks remain part of this implementation scrum.

### Frontend work

1. Add a small geolocation controller or hook to hold `idle`, `explaining`, `requesting`, `success`, and error states. Check `window.isSecureContext` and `navigator.geolocation`; guard against late callbacks after route unmount or a newer request. Treat browser permission state as advisory: `navigator.permissions` may be absent or inconsistent, so the geolocation callback determines the result.
2. Update [MapView](../../app/src/components/map/MapView.jsx) and [map.css](../../app/src/components/map/map.css) for the explanation, status/fallback UI, **You are here** marker, and reduced-motion styling. Keep the user marker synchronized with React state and remove its layer/listeners on cleanup. Validate finite latitude/longitude before rendering or centering. Do not add event marker layers.
3. Request a single fix with `getCurrentPosition()` after opt-in, with a finite timeout. Support explicit refresh; do not start continuous location tracking. Keep coordinates out of event services, URLs, browser storage, and analytics.
4. Clear the fix and ignore pending callbacks on **Stop using my location**, logout, or leaving the map route. Returning to the map starts the app's opt-in flow again; browser permission may still be remembered separately. Do not change event fetching, distance settings, or the Events screen.
5. Keep browser capture and permission state in a reusable hook, explanation/status rendering in the UI, and marker/centering behavior in the Leaflet integration. Own the hook in a stable map-route component so visual layout changes do not reset the current visit. Leaving that route still clears location. A future map-library replacement should require adapting the map integration rather than rewriting browser capture.

### Privacy and security requirements for Scrum 11

- **Consent:** The app explanation and affirmative button are the product-level consent step; the browser prompt is a separate platform permission. Track the choice and request status in component memory for the current map visit (`not requested`, `declined`, `requested`, `granted`, `denied`, `unavailable`). This temporary state supports the permission UI; it is not a persistent consent record. Do not launch geolocation automatically on later visits based on a previously granted browser permission. Scrum 11 adds no server-side consent storage; Scrum 15 decides whether a separate consent record is needed.
- **Retention:** Keep coordinates only in frontend memory while the map feature is active. Do not write them to the profile, database, localStorage, sessionStorage, event cache, or telemetry. Clear the fix on **Stop using my location**, logout, or leaving the map route; a page reload also clears it. Browser permission is managed separately by the browser.
- **Transport:** Use HTTPS in deployment for browser geolocation (localhost is allowed for development). During Scrum 11, no location payload is sent to Sociable's backend, Supabase, or a nearby-events microservice, and no new API or CSRF flow is required. Do not put coordinates in URLs, error messages, or logs. Scrum 15 must define and verify its service transport separately before enabling transmission.
- **Third parties:** Centering the OpenStreetMap tile layer on a user's location causes tile requests that can reveal the viewed area to the tile provider. Review that disclosure and the tile provider's policy before release; if this is unacceptable, serve tiles through an approved provider/proxy and document its retention policy. The user marker should never expose the coordinate to other users.

### Implementation verification

Run the existing frontend Vitest suite, then manually check permission allow/deny, stop, refresh, reset, returning to the map, and mobile/desktop layouts in a secure browser context. Verify a granted fix displays the user marker, denial leaves the map usable, and leaving the route or logging out clears location. Inspect storage and network behavior to confirm no coordinate persistence or location payload to Sociable services. Record cases that cannot be exercised manually for follow-up in Scrum 17.

New frontend geolocation, marker, lifecycle, and privacy unit tests belong to Scrum 17. Backend nearby-endpoint verification belongs to Scrum 15; no such endpoint is implemented in Scrum 11.

### Definition of done

- A user explicitly opts in, the map centers on their position, and a **You are here** marker appears.
- Denied, unavailable, and timeout paths have clear, usable fallbacks.
- Coordinates remain temporary frontend state and are not stored in Supabase or sent to a nearby-events service.
- Existing frontend checks pass; permission, map controls, lifecycle, and temporary location handling are manually verified. New frontend unit-test coverage remains assigned to Scrum 17.

## Scrum 15 — Privacy and nearby-events integration

**Status: planned; decisions below are pending.** Completing Scrum 11 does not complete this scrum or authorize sending coordinates to a service. Its objective is to ensure user location data is handled per privacy requirements: decide whether/how location is persisted, add appropriate consent tracking, and confirm the location payload flows securely from the client to the nearby-events microservice.

### Decisions required before enabling transmission

| Decision | What must be documented | Starting recommendation / status |
| --- | --- | --- |
| Purpose and precision | Why the nearby-events service needs location, the minimum precision required, and when requests occur. | Pending. Send only the precision and fields needed for the agreed lookup. |
| Persistence and retention | Whether coordinates are retained in the client, service, database, caches, or infrastructure; retention duration, access, and deletion behavior where applicable. | Pending. Prefer no persistent coordinate storage unless a concrete requirement justifies it. |
| Consent tracking | Whether a separate consent record is needed; its fields, storage, lifetime, and withdrawal behavior. Distinguish app consent from browser permission. | Pending. Scrum 11's temporary UI state alone is not evidence of consent for service transmission. Avoid putting coordinates in consent records. |
| Service contract and security | Endpoint ownership and availability, request/response fields, coordinate validation, authentication/authorization, HTTPS across service hops, and relevant CSRF protections for the chosen authentication model. | Pending. Do not invent an endpoint or assume the existing authentication flow covers it. Keep coordinates out of URLs. |
| Observability and failure handling | How application logs, access logs, traces, analytics, and error reporting avoid recording coordinates; timeout/retry behavior and the fallback if the service fails. | Pending. Keep the map and ordinary event browsing usable without a successful nearby lookup. |

### Implementation work after decisions are agreed

1. Record the persistence and consent decisions, including an explicit no-persistence decision if that is chosen. Add storage or schema changes only if the agreed requirements need them.
2. Update the explanation before enabling transmission: describe the nearby-event lookup, who receives the location, and actual retention behavior. Do not reuse the map-only explanation as consent for a new purpose. Keep “We won't save your location” only if it accurately describes the agreed behavior.
3. Implement the agreed consent tracking and withdrawal behavior. Define how **Stop using my location**, logout, and route exit affect pending service requests and any retained data. Stopping future requests cannot undo data already received by a service.
4. Implement or verify the client-to-microservice location payload flow against the agreed contract. Keep service integration separate from the browser geolocation hook and map rendering.
5. Verify transport, access controls, validation, retention, and logging behavior across the actual request path. Keep raw coordinates out of URLs, analytics, error messages, and logs. Review any additional processors alongside the existing map tile provider disclosure.

### Tests and verification

Verify service integration and deployed privacy behavior in Scrum 15. New frontend unit tests belong to Scrum 17; they do not replace service or deployment verification.

| Area | Cases |
| --- | --- |
| Consent | No payload before the agreed consent step; declining leaves browsing usable; withdrawal prevents new requests and pending responses cannot restore stopped state. Verify any consent records match the agreed fields and lifetime. |
| Payload and access | Only agreed fields and precision are sent; invalid coordinates are rejected; authentication and authorization behave as specified. |
| Transport | Verify HTTPS across the deployed client-to-service path and any intermediate service hops; coordinates do not appear in request URLs. |
| Persistence and observability | Verify the chosen retention/deletion policy or absence of persistence, including caches and infrastructure; inspect logs, traces, analytics, and error reporting for coordinate leakage using synthetic test data. |
| Failure and lifecycle | Exercise timeouts, service errors, logout, route exit, and stopping location while a request is pending. Map use and ordinary event browsing remain available. |

### Definition of done

- Persistence, retention, location precision, and consent-tracking decisions are documented and implemented as agreed.
- User-facing copy accurately describes nearby-event lookup and location handling before transmission begins.
- The agreed location payload reaches the nearby-events microservice securely, with verified access controls and validation.
- Tests and deployment verification confirm consent, withdrawal, transport, retention, and observability requirements.
- Event pins, selection, filtering, and results UI remain separate work unless explicitly added to scope.

## Scrum 17 — Frontend unit tests

Write frontend unit tests for the implementations from Scrum 11 and Scrum 15, using mocked browser geolocation and service responses. Align expectations with the final Scrum 15 decisions; mocked frontend requests cannot prove deployed transport or server retention.

### Planned coverage

| Area | Cases |
| --- | --- |
| Frontend geolocation | Mock granted, denied, API unavailable, insecure context, timeout, and generic error; verify explanation precedes the browser request, Not now makes no request, retry/fallback text appears, and no request runs on initial render. Check invalid coordinates and duplicate-request prevention. |
| Frontend map | Given mock coordinates, verify marker creation, accessible label, centering, recentering without a device request, explicit refresh, reset preserving the marker, cleanup, and no duplicate markers. Verify reduced-motion handling where testable; retain a browser check for visual CSS behavior. Ensure this location feature adds no event markers. |
| Location lifecycle | Verify stop, logout, and route exit clear the fix; late or older callbacks cannot restore or overwrite it. Returning to the map requires app opt-in again. |
| Privacy and service boundary | Verify coordinates stay out of URLs, logs, and analytics. For the map-only flow, verify no location payload is sent to Sociable services. For the Scrum 15 integration, verify transmission occurs only after the agreed consent step and contains only agreed fields. Assert storage, consent tracking, and withdrawal behavior against the documented decisions. |
| Service failure | Mock timeout and service-error responses; verify usable fallbacks and that pending responses cannot restore stopped location state. |

### Definition of done

- Frontend unit tests cover the agreed geolocation, map, lifecycle, and privacy/service behaviors.
- Tests use synthetic coordinates and mocked browser/service APIs rather than real device location or live service calls.
- The frontend Vitest suite passes, with no regressions in existing tests.
- Behavior requiring real browser permissions, visual inspection, or deployment verification is documented separately from unit-test coverage.
