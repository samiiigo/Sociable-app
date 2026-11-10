## Scope

This plan covers requesting browser location permission, centering the map, showing the user's own location, and handling failures. Event locations, event pins, and event selection on the map belong to a separate user story owned by a teammate. Fetching nearby events, event filtering, results panels, nearby APIs, and database changes are outside this plan.

## Current starting point

- The `/map` route uses Leaflet, opens on San Marcos, and has a Reset view button. It has no user marker yet ([MapView](../../app/src/components/map/MapView.jsx)).
- The map route is inside the authenticated app ([App](../../app/src/App.jsx)). Showing a local user marker requires no new backend authentication rule or endpoint.
- The profile table does not need a location attribute: the user's coordinates will remain temporarily in frontend memory.


This section defines the permission-request flow and visual treatment of the user's location for implementation in later scrums. It does not implement event discovery or change the Events screen.

### Screen layout and entry point

- On `/map`, keep the current San Marcos map and **Reset view** control. Add a prominent **Use my location** button in the map toolbar. Do not request location on page load, login, or entry to the route.
- Put an inline status/explanation panel directly below the toolbar, where it remains visible without covering the map. Keep the rest of the map layout as it is; do not add a side panel or a results list to this page.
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

## Frontend work

1. Add a small geolocation controller or hook to hold `idle`, `explaining`, `requesting`, `success`, and error states. Check `window.isSecureContext` and `navigator.geolocation`; guard against late callbacks after route unmount or a newer request. Treat browser permission state as advisory: `navigator.permissions` may be absent or inconsistent, so the geolocation callback determines the result.
2. Update [MapView](../../app/src/components/map/MapView.jsx) and [map.css](../../app/src/components/map/map.css) for the explanation, status/fallback UI, **You are here** marker, and reduced-motion styling. Keep the user marker synchronized with React state and remove its layer/listeners on cleanup. Validate finite latitude/longitude before rendering or centering. Do not add event marker layers.
3. Request a single fix with `getCurrentPosition()` after opt-in, with a finite timeout. Support explicit refresh; do not start continuous location tracking. Keep coordinates out of event services, URLs, browser storage, and analytics.
4. Clear the fix and ignore pending callbacks on **Stop using my location**, logout, or leaving the map route. Returning to the map starts the app's opt-in flow again; browser permission may still be remembered separately. Do not change event fetching, distance settings, or the Events screen.

## Privacy and security decisions

- **Consent:** The app explanation and affirmative button are the product-level consent step; the browser prompt is a separate platform permission. Track the choice and request status in component memory for the current map visit (`not requested`, `declined`, `requested`, `granted`, `denied`, `unavailable`). Do not launch geolocation automatically on later visits based on a previously granted browser permission. This plan adds no server-side consent storage.
- **Retention:** Keep coordinates only in frontend memory while the map feature is active. Do not write them to the profile, database, localStorage, sessionStorage, event cache, or telemetry. Clear the fix on **Stop using my location**, logout, or leaving the map route; a page reload also clears it. Browser permission is managed separately by the browser.
- **Transport:** Use HTTPS in deployment for browser geolocation (localhost is allowed for development). This feature sends no location payload to Sociable's backend or Supabase and requires no new API or CSRF flow. Do not put coordinates in URLs, error messages, or logs.
- **Third parties:** Centering the OpenStreetMap tile layer on a user's location causes tile requests that can reveal the viewed area to the tile provider. Review that disclosure and the tile provider's policy before release; if this is unacceptable, serve tiles through an approved provider/proxy and document its retention policy. The user marker should never expose the coordinate to other users.

## Tests and verification

| Area | Cases |
| --- | --- |
| Frontend geolocation | Mock granted, denied, API unavailable, insecure context, timeout, and generic error; verify explanation precedes the browser request, retry/fallback text appears, and no request runs on initial render. |
| Frontend map | Given mock coordinates, verify the user's marker/layer creation, accessible marker label, recentering, cleanup, no duplicate markers, and reduced-motion behavior. Assert that no event markers are added. |
| Location lifecycle | Verify stop, logout, and route exit clear the fix; late callbacks cannot restore it. Returning to the map requires app opt-in again. |
| Privacy | Verify coordinates are not written to persistent storage or URLs, and no user-location payload is sent to the backend or Supabase. |

Run the frontend Vitest suite, then manually test permission allow/deny, returning to the map, and mobile/desktop layouts in a secure browser context. Verify a granted fix displays the user marker and denial leaves the map usable. Backend nearby-endpoint tests are outside the clarified scope because no such endpoint is being implemented.

## Definition of done

- A user explicitly opts in, the map centers on their position, and a **You are here** marker appears.
- Denied, unavailable, and timeout paths have clear, usable fallbacks.
- Coordinates remain temporary frontend state and are not stored in Supabase or sent to a nearby-events service.
- Frontend geolocation, marker, lifecycle, and privacy tests pass; permission behavior is manually checked in a browser.
