## Scope

This plan shows only the user's own location on the map. Event locations, event pins, and event selection on the map belong to a separate user story owned by a teammate. Nearby events, if displayed for this story, appear in a separate list.

## Current starting point

- The `/map` route uses Leaflet, opens on San Marcos, and has a Reset view button. It has no user marker yet ([MapView](../../app/src/components/map/MapView.jsx)).
- The frontend loads events through the same-origin `/api/events` client ([eventService](../../app/src/services/eventService.js)). Nearby results can use the same data-access pattern without adding events to the map.
- The backend exposes event list and detail routes, but no nearby route ([EventController](../../services/backend/src/main/java/com/sociable/controller/EventController.java)). Event records have latitude and longitude; the database also maintains a PostGIS `location` point and a spatial index ([initial migration](../../supabase/migrations/20260924044318_initial_schema_and_rls.sql)).
- Settings already saves a 1–50 mile distance preference, defaulting to 10 miles ([settings](../../app/src/lib/settings.js)). The discovery slider is not yet connected to a nearby query.
- The map route is inside the authenticated app ([App](../../app/src/App.jsx)). The current security rules allow event GET requests, but a new POST nearby route will need an explicit rule ([SecurityConfig](../../services/backend/src/main/java/com/sociable/config/SecurityConfig.java)).

## Experience and permission design

1. Open the map at its current San Marcos default. Do not request location when the page loads.
2. Add a visible **Use my location** button near the map heading. Before invoking the browser permission prompt, show a short explanation: **“Use your location to show events near you? Sociable uses it for this search and does not save your location.”** Actions: **Use my location** and **Not now**. The first action calls `navigator.geolocation.getCurrentPosition()`; the second closes the explanation and leaves the map unchanged. This click is the only automatic trigger for the browser prompt.
3. While waiting, show **“Finding your location…”** and disable duplicate requests. Use a finite timeout (for example, 10 seconds), a modest `maximumAge` (for example, 60 seconds), and `enableHighAccuracy: false` initially. If the result is stale beyond the chosen limit, offer a retry. Do not start continuous tracking or `watchPosition` for this story.
4. On success, pan/zoom to the coordinates, show a distinct **You are here** marker (filled accent dot with a contrasting ring and optional subtle pulse), and fetch events inside the saved distance radius. Give the marker an accessible name. Respect `prefers-reduced-motion` by removing the pulse. Keep the map usable for keyboard and touch navigation. A **Recenter** action can reuse the current in-memory fix; a **Refresh location** action asks for a new fix.
5. Display nearby events in a list outside the map, with a count, distance in miles, and an empty state: **“No events found within {radius} miles. Try a wider distance.”** Do not place event pins on the map. Keep **Reset view** as the explicit way back to San Marcos.
6. If the user denies permission, show **“Location is off. You can still explore the map and browse events. To use your location, enable it in your browser settings and try again.”** Provide **Browse events** and **Try again** actions. For unavailable API, insecure context, timeout, or position errors, show a specific short message and a retry when useful. Never leave a loading spinner running after an error. The map remains manually pannable and event browsing remains available. Do not imply that retry can override a browser-level denial.

The nearby label is only shown after a successful location fix. Manual panning alone must not silently send the map center as a device location. If a later iteration adds **Search this area**, label it separately and send the chosen map center only after an explicit click.

## Frontend work

1. Add a small geolocation controller or hook to hold `idle`, `explaining`, `requesting`, `success`, and error states. Check `window.isSecureContext` and `navigator.geolocation`; guard against late callbacks after route unmount or a newer request. Treat browser permission state as advisory: `navigator.permissions` may be absent or inconsistent, so the geolocation callback determines the result.
2. Update [MapView](../../app/src/components/map/MapView.jsx) and [map.css](../../app/src/components/map/map.css) for the explanation, status/fallback UI, **You are here** marker, and reduced-motion styling. Keep the user marker synchronized with React state and remove its layer/listeners on cleanup. Validate finite latitude/longitude before rendering or centering. Do not add event marker layers.
3. Add a separate nearby-events list outside the map, and add `getNearbyEvents()` to [eventService](../../app/src/services/eventService.js), reusing event normalization. Keep nearby responses and coordinates out of the existing general event cache, localStorage, URL/search params, and analytics. The map's data remains limited to the user's own position.
4. Read the saved distance from [SettingsPage](../../app/src/components/settings/SettingsPage.jsx) when starting a nearby search. Also offer a radius control on the map; changing it refetches with the current in-memory position and saves the new preference. Changing distance on the separate Settings route takes effect on the next explicitly started map search, because leaving the map clears the location fix. Cancel older requests so a slow response cannot overwrite newer results.

## Nearby API and database work

**Proposed contract:** `POST /api/events/nearby` with JSON body `{ "latitude": 29.8833, "longitude": -97.9414, "radiusMiles": 10, "page": 0, "size": 20 }`. Return the existing page shape (`content`, `totalElements`, etc.); each item contains the event fields plus `distanceMiles`. Update frontend normalization to retain that distance. Order by distance ascending and then event ID as a stable tie-breaker. Only include events with coordinates and a future start time. A normal empty page is `200`; malformed or out-of-range input is `400`. Validate latitude as -90 to 90 and longitude as -180 to 180; bound `radiusMiles` to 1–50 and page size to a reasonable maximum. Use a POST body so coordinates do not enter URL history or query-string logs. The request should be same-origin, include the existing session and CSRF token using the current frontend request pattern, and use `cache: 'no-store'`.

Add a validated request DTO, controller route, service method, and repository query in the backend. Use PostGIS `ST_DWithin` on the event `location` point cast to `geography` with a radius converted to meters; calculate distance with `ST_Distance` using the same geography type. Check the query plan and add a matching GiST expression index on `location::geography` in a migration if needed; the existing geometry index may not serve the geography cast. Avoid fetching all events into Java to calculate distances. Add an explicit authenticated POST rule for the route in [SecurityConfig](../../services/backend/src/main/java/com/sociable/config/SecurityConfig.java) before the catch-all deny rule. Preserve the current general event endpoints.

## Privacy and security decisions

- **Consent:** The app explanation and affirmative button are the product-level consent step; the browser prompt is a separate platform permission. Track the choice and request status in component memory for the current visit (`not requested`, `declined`, `requested`, `granted`, `denied`, `unavailable`). Do not infer consent from a previously granted browser permission or launch geolocation automatically on later visits. There is no need for a server-side consent record for this on-demand search; if product/legal requirements call for an audit record later, review that requirement before adding storage.
- **Retention:** Keep coordinates only in memory while the map feature is active. Do not write them to the profile, database, localStorage, sessionStorage, event cache, or telemetry. Clear the fix and nearby results on logout or when leaving the map route. Browser permission is managed by the browser, and the UI should explain how to revoke it there.
- **Transport:** Require HTTPS in deployment (localhost is allowed for development). Send coordinates only to the same-origin API route over TLS with the authenticated session and CSRF protection. Do not put coordinates in URLs, exception text, application/access logs, traces, or analytics. Mark request/response as non-cacheable and check proxy/CDN behavior.
- **Third parties:** Centering the OpenStreetMap tile layer on a user's location causes tile requests that can reveal the viewed area to the tile provider. Review that disclosure and the tile provider's policy before release; if this is unacceptable, serve tiles through an approved provider/proxy and document its retention policy. The user marker should never expose the coordinate to other users.

## Tests and verification

| Area | Cases |
| --- | --- |
| Frontend geolocation | Mock granted, denied, API unavailable, insecure context, timeout, and generic error; verify explanation precedes the browser request, retry/fallback text appears, and no request runs on initial render. |
| Frontend map | Given mock coordinates, verify the user's marker/layer creation, accessible marker label, recentering, cleanup, no duplicate markers, and reduced-motion behavior. Assert that no event markers are added. |
| Nearby list | Verify result count, distances, radius changes, and no-results state outside the map. |
| Frontend API | Verify the nearby payload uses a POST body, saved radius, same-origin path, session/CSRF, `no-store`, error handling, and cancellation of stale requests. Verify no coordinates enter storage or URL. |
| Backend service/repository | Verify radius and coordinate validation, future-event and null-location filtering, distance ordering, radius boundary, pagination, and empty results. Use a PostGIS-backed integration test for actual spatial SQL; mock-only unit tests cannot prove distance calculations. |
| Backend controller/security | Verify valid and invalid payloads, authentication and CSRF requirements, response shape, and cache headers. |

Run the frontend Vitest suite and backend Maven tests, then manually test permission allow/deny and mobile/desktop layouts in a secure browser context. Include one end-to-end check that a granted fix produces nearby results and that denial still permits normal event browsing.

## Definition of done

- A user explicitly opts in and sees only their own position on the map. Nearby events appear in a separate list ordered by proximity within the chosen radius.
- Denied, unavailable, timeout, and empty-result paths have clear, usable fallbacks.
- Coordinates are ephemeral, excluded from URLs and persistent storage, and sent only through the protected API path.
- Frontend branch tests and backend endpoint/spatial tests pass; permission behavior is manually checked in a browser.
