import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import L from "leaflet";
import { ChevronDown, MapPin, Navigation, RotateCcw, SlidersHorizontal } from "lucide-react";
import "leaflet/dist/leaflet.css";
import "./map.css";
import { hasMapCoordinates, normalizeMapCoordinates, useEventMapPins } from "./EventMapPins";
import { isMapEventCurrent, localDay, matchesMapDateRange } from "./mapDateFilter.jsx";
import { DateFilterPopover } from "./DateFilterPopover.jsx";
import { delayUntil, nextEventBoundary } from "../../lib/eventTime";
import { eventPath } from "../../lib/eventRoutes";
import { getSettings } from "../../lib/settings";
import { getEventById, getMapData } from "../../services/eventService";

const SAN_MARCOS = [29.8833, -97.9414];
const DEFAULT_ZOOM = 13;
const LOCATION_ZOOM = 14;
const LOCATION_PANEL_HIDDEN_KEY = 'sociable.map.locationPanelHidden';

const controlClass =
  "sociable-map-control rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] hover:bg-[var(--color-surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

const userIcon = L.divIcon({
  className: "sociable-user-location-icon",
  html: '<span class="sociable-user-location-dot" aria-hidden="true"></span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

export function MapView({ events: suppliedEvents, isLoading: suppliedLoading = false, isPreview = false, geolocation, mapSession }) {
  const localSession = useRef(null);
  const viewSession = mapSession ?? localSession;
  const [showPastEvents] = useState(() => getSettings().showPastEvents);
  const [remote, setRemote] = useState({ events: EMPTY_EVENTS, clusters: [], loading: true, refreshing: false, error: '' });
  const events = suppliedEvents ?? remote.events;
  const isLoading = suppliedEvents === undefined ? remote.loading : suppliedLoading;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetEventId = searchParams.get('event');
  const [pendingFocus, setPendingFocus] = useState(null);
  const [targetError, setTargetError] = useState('');
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const userMarkerRef = useRef(null);
  const [isEventListOpen, setIsEventListOpen] = useState(false);
  const [isHeaderExpanded, setIsHeaderExpanded] = useState(false);
  const [isDateFilterOpen, setIsDateFilterOpen] = useState(false);
  const [fromDate, setFromDate] = useState(() => showPastEvents ? '' : localDay(new Date()));
  const [toDate, setToDate] = useState('');
  const [clock, setClock] = useState(() => Date.now());
  const now = new Date(clock);
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const filterButtonRef = useRef(null);
  const closeDateFilter = useCallback(() => {
    setIsDateFilterOpen(false);
    filterButtonRef.current?.focus();
  }, []);
  const hasDateFilter = Boolean((fromDate && fromDate !== today) || toDate);
  const [isLocationPanelHidden, setIsLocationPanelHidden] = useState(() => {
    try {
      return sessionStorage.getItem(LOCATION_PANEL_HIDDEN_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(LOCATION_PANEL_HIDDEN_KEY, String(isLocationPanelHidden));
    } catch {
      // Keep the controls usable when browser storage is unavailable.
    }
  }, [isLocationPanelHidden]);

  useEffect(() => {
    const current = Date.now();
    const midnight = new Date(current);
    midnight.setHours(24, 0, 0, 0);
    const boundary = nextEventBoundary(events, current);
    const timer = setTimeout(() => setClock(Date.now()), delayUntil(Math.min(boundary ?? Infinity, midnight.getTime()), current));
    const refreshClock = () => setClock(Date.now());
    window.addEventListener('focus', refreshClock);
    document.addEventListener('visibilitychange', refreshClock);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshClock);
      document.removeEventListener('visibilitychange', refreshClock);
    };
  }, [events, clock]);

  const {
    status,
    coordinates,
    explain,
    decline,
    continueRequest,
    refresh,
    stop,
  } = geolocation;

  const locationButtonRef = useRef(null);
  const statusPanelRef = useRef(null);
  const previousStatusRef = useRef(status);

  useEffect(() => {
    if (previousStatusRef.current === status) return;

    if (status === "idle") {
      locationButtonRef.current?.focus();
    } else if (!isLocationPanelHidden) {
      statusPanelRef.current?.focus();
    }

    previousStatusRef.current = status;
  }, [status, isLocationPanelHidden]);

  useEffect(() => {
    const map = L.map(containerRef.current, {
      center: viewSession.current?.center ?? SAN_MARCOS,
      zoom: viewSession.current?.zoom ?? DEFAULT_ZOOM,
      minZoom: 3,
      maxZoom: 19,
      zoomControl: false,
      maxBounds: [
        [-85.0511, -Infinity],
        [85.0511, Infinity],
      ],
      maxBoundsViscosity: 1,
    });

    mapRef.current = map;
    const rememberView = () => {
      const center = map.getCenter();
      viewSession.current = {
        ...viewSession.current,
        center: [center.lat, center.lng],
        zoom: map.getZoom(),
      };
    };
    map.on('moveend', rememberView);

    L.control.zoom({ position: "bottomright" }).addTo(map);

    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        // Load the final zoom level instead of intermediate animation levels,
        // and retain nearby loaded tiles when the user pans back.
        updateWhenZooming: false,
        keepBuffer: 3,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    );
    tiles.addTo(map);

    // Layout changes must not pan the viewport and start another data refresh.
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(containerRef.current);

    return () => {
      rememberView();
      map.off('moveend', rememberView);
      observer.disconnect();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      tiles.off();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    setTargetError('');
    setPendingFocus(null);
    if (!targetEventId) return;
    const controller = new AbortController();
    const locate = async () => {
      try {
        const event = suppliedEvents === undefined
          ? await getEventById(targetEventId, { signal: controller.signal })
          : suppliedEvents.find((item) => item.id === targetEventId);
        if (controller.signal.aborted) return;
        if (!event || !hasMapCoordinates(event)) {
          setTargetError('This event does not have a map location available.');
          return;
        }
        setPendingFocus(event.id);
        setFromDate('');
        setToDate('');
        mapRef.current?.setView(normalizeMapCoordinates(event), 16, { animate: false });
      } catch {
        if (!controller.signal.aborted) setTargetError('Could not locate this event. Please try again.');
      }
    };
    locate();
    return () => controller.abort();
  }, [targetEventId, suppliedEvents]);

  useEffect(() => {
    if (suppliedEvents !== undefined) return;
    const map = mapRef.current;
    if (!map) return;
    let controller;
    let timer;
    let popupPan = false;
    const readViewport = () => {
      const bounds = map.getBounds();
      const west = bounds.getWest();
      const east = bounds.getEast();
      const wrap = (value) => ((value + 180) % 360 + 360) % 360 - 180;
      return {
        minLatitude: Math.max(-85.0511, bounds.getSouth()),
        minLongitude: east - west >= 360 ? -180 : wrap(west),
        maxLatitude: Math.min(85.0511, bounds.getNorth()),
        maxLongitude: east - west >= 360 ? 180 : wrap(east),
        zoom: Math.round(map.getZoom()),
      };
    };
    const retainVisibleEvents = () => {
      const viewport = readViewport();
      setRemote((previous) => {
        const visible = previous.events.filter((event) => {
          const coordinates = normalizeMapCoordinates(event);
          if (!coordinates) return false;
          const [latitude, longitude] = coordinates;
          const longitudeVisible = viewport.minLongitude <= viewport.maxLongitude
            ? longitude >= viewport.minLongitude && longitude <= viewport.maxLongitude
            : longitude >= viewport.minLongitude || longitude <= viewport.maxLongitude;
          return latitude >= viewport.minLatitude && latitude <= viewport.maxLatitude && longitudeVisible;
        });
        if (previous.refreshing && !previous.error && visible.length === previous.events.length) return previous;
        return { ...previous, events: visible.length === previous.events.length ? previous.events : visible, refreshing: true, error: '' };
      });
    };
    const load = () => {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      const viewport = readViewport();
      retainVisibleEvents();
      getMapData(viewport, { signal: requestController.signal }).then((data) => {
        if (!requestController.signal.aborted) setRemote({ ...data, loading: false, refreshing: false, error: '' });
      }).catch((error) => {
        if (!requestController.signal.aborted) setRemote((previous) => ({ ...previous, loading: false, refreshing: false, error: error.message }));
      });
    };
    const schedule = () => {
      if (popupPan) { popupPan = false; return; }
      controller?.abort();
      clearTimeout(timer);
      retainVisibleEvents();
      timer = setTimeout(load, 200);
    };
    const onPopupPan = () => { popupPan = true; };
    const onMoveStart = () => {
      if (popupPan) return;
      controller?.abort();
      clearTimeout(timer);
    };
    const onMove = () => { if (!popupPan) retainVisibleEvents(); };
    map.on('autopanstart', onPopupPan);
    map.on('movestart', onMoveStart);
    map.on('move', onMove);
    map.on('moveend', schedule);
    load();
    const refreshTimer = setInterval(schedule, 60_000);
    return () => {
      map.off('moveend', schedule);
      map.off('movestart', onMoveStart);
      map.off('move', onMove);
      map.off('autopanstart', onPopupPan);
      clearTimeout(timer);
      clearInterval(refreshTimer);
      controller?.abort();
    };
  }, [suppliedEvents]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!coordinates) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    const position = [coordinates.latitude, coordinates.longitude];

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(position);
    } else {
      const marker = L.marker(position, {
        icon: userIcon,
        title: "You are here",
        keyboard: true,
      }).addTo(map);

      marker.getElement()?.setAttribute("aria-label", "You are here");
      userMarkerRef.current = marker;
    }

    // Restore the marker without overriding a manually chosen viewport.
    // A new fix (including one received on another route) still recenters.
    if (viewSession.current?.lastFix !== coordinates) {
      if (!targetEventId) map.setView(position, LOCATION_ZOOM);
      viewSession.current = { ...viewSession.current, lastFix: coordinates };
    }
  }, [coordinates, viewSession, targetEventId]);

  const viewEventDetails = useCallback((event) => {
    navigate(event.id == null ? "/events" : eventPath(event.id));
  }, [navigate]);
  const mapEvents = useMemo(() => isLoading ? EMPTY_EVENTS : events.filter(
    (event) => hasMapCoordinates(event) && (showPastEvents || isMapEventCurrent(event, clock)) && matchesMapDateRange(event, fromDate, toDate),
  ), [events, isLoading, fromDate, toDate, clock, showPastEvents]);
  const { popups: eventPopups, showEvent } = useEventMapPins(mapRef, mapEvents, viewEventDetails, suppliedEvents === undefined ? remote.clusters : null, suppliedEvents === undefined && remote.refreshing);
  useEffect(() => {
    if (!pendingFocus) return;
    const event = mapEvents.find((item) => item.id === pendingFocus);
    if (event && showEvent(event, { recenter: false })) setPendingFocus(null);
  }, [mapEvents, showEvent, pendingFocus]);
  const pinCount = mapEvents.length;

  function recenter() {
    if (!coordinates) return;

    mapRef.current?.setView(
      [coordinates.latitude, coordinates.longitude],
      LOCATION_ZOOM,
    );
  }

  function browseEvents() {
    navigate("/events");
  }

  const stopLocationButton = (
    <button type="button" onClick={stop} className={controlClass} aria-label="Stop using my location" title="Clear your location from the map. Browser permission is managed in browser settings.">
      <span className="sm:hidden">Stop location</span>
      <span className="hidden sm:inline">Stop using my location</span>
    </button>
  );

  return (
    <section
      aria-label="Explore the map"
      className="relative isolate z-0 flex h-full min-h-0 min-w-0 flex-1 flex-col bg-[var(--color-bg)]"
    >
      <div className="sociable-map-header flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-6" data-expanded={isHeaderExpanded}>
        <div>
          <h1 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
            <MapPin
              aria-hidden="true"
              className="size-4 text-[var(--color-accent-text)]"
            />
            Explore San Marcos
          </h1>

          <p id="map-header-description" className="sociable-map-description mt-1 text-xs text-[var(--color-muted)]">
            <span className="sm:hidden">Tap a pin for details · Pinch to zoom</span>
            <span className="hidden sm:inline">Select an event pin for details. Drag to explore or use + / − to zoom.</span>
          </p>
        </div>

        <button type="button" className={`${controlClass} sociable-map-header-toggle`} aria-expanded={isHeaderExpanded} aria-controls="map-header-description map-header-actions location-status-panel" onClick={() => {
          if (isHeaderExpanded) setIsLocationPanelHidden(true);
          setIsHeaderExpanded((expanded) => !expanded);
        }}>
          {isHeaderExpanded ? 'Hide tools' : 'Map tools'}
          <ChevronDown aria-hidden="true" size={14} className={isHeaderExpanded ? 'rotate-180' : ''} />
        </button>
        <div id="map-header-actions" className="sociable-map-header-actions flex flex-wrap gap-2">
          {status === "idle" && (
            <button
              type="button"
              onClick={() => {
                setIsLocationPanelHidden(false);
                explain();
              }}
              className={controlClass}
              ref={locationButtonRef}
            >
              <Navigation aria-hidden="true" className="mr-1 inline size-3.5" />
              Use my location
            </button>
          )}

          {status !== "idle" && (
            <button
              type="button"
              onClick={() => setIsLocationPanelHidden((hidden) => !hidden)}
              aria-expanded={!isLocationPanelHidden}
              aria-controls="location-status-panel"
              className={controlClass}
            >
              {isLocationPanelHidden ? "Show location panel" : "Hide location panel"}
            </button>
          )}

          <button
            type="button"
            onClick={() => mapRef.current?.setView(SAN_MARCOS, DEFAULT_ZOOM)}
            className={controlClass}
          >
            <RotateCcw aria-hidden="true" className="mr-1 inline size-3.5" />
            Reset view
          </button>
        </div>
      </div>

      {status !== "idle" && (
        <div
          id="location-status-panel"
          hidden={isLocationPanelHidden}
          ref={statusPanelRef}
          tabIndex={-1}
          className="sociable-map-location-panel border-b border-[var(--color-border)] px-4 py-3 text-sm text-[var(--color-text)] sm:px-6"
        >
          {status === "explaining" && (
            <>
              <p role="status" className="font-semibold">
                Show your location on the map?
              </p>
              <p className="mt-1">
                Sociable will use your device&apos;s location to center the map and
                show your position. Your coordinates stay temporarily in this
                page&apos;s memory while you navigate around the app. We don&apos;t
                save them to your account or send them to Sociable&apos;s backend.
                They are cleared when you stop using location, log out, or reload
                the page.
              </p>

              <p className="mt-1">
                Map tiles are loaded from OpenStreetMap, which receives your IP
                address and requests identifying the area you view. Your browser
                may also ask for location permission.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={continueRequest} className={controlClass}>
                  Continue
                </button>
                <button type="button" onClick={decline} className={controlClass}>
                  Not now
                </button>
              </div>
            </>
          )}

          {status === "requesting" && (
            <>
              <p role="status" className="flex items-center gap-2">
                <span className="sociable-location-spinner" aria-hidden="true" />
                Finding your location…
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={browseEvents} className={controlClass}>
                  Browse all events
                </button>
                {stopLocationButton}
              </div>
            </>
          )}

          {status === "success" && (
            <>
              <p role="status" className="font-semibold">
                Showing your location
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={recenter} className={controlClass}>
                  Recenter
                </button>
                <button type="button" onClick={refresh} className={controlClass}>
                  Refresh location
                </button>
                {stopLocationButton}
              </div>
            </>
          )}

          {status === "denied" && (
            <>
              <p role="status" className="font-semibold">
                Location access is off.
              </p>
              <p className="mt-1">
                You can still explore the map and browse events. To try again,
                allow location in your browser settings.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={explain} className={controlClass}>
                  Try again
                </button>
                <button type="button" onClick={browseEvents} className={controlClass}>
                  Browse all events
                </button>
              </div>
            </>
          )}

          {status === "unavailable" && (
            <>
              <p role="status" className="font-semibold">
                Location isn't available here.
              </p>
              <p className="mt-1">
                Use a supported browser and a secure connection, or browse all
                events.
              </p>
              <div className="mt-3">
                <button type="button" onClick={browseEvents} className={controlClass}>
                  Browse all events
                </button>
              </div>
            </>
          )}

          {(status === "timeout" || status === "error") && (
            <>
              <p role="status" className="font-semibold">
                We couldn't find your location.
              </p>
              <p className="mt-1">
                Check your device's location settings and try again.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={explain} className={controlClass}>
                  Try again
                </button>
                <button type="button" onClick={browseEvents} className={controlClass}>
                  Browse all events
                </button>
              </div>
            </>
          )}
          {status !== "success" && status !== "requesting" && coordinates !== null && (
            <div className="mt-3">
              {stopLocationButton}
            </div>
          )}
        </div>
      )}

      {targetError && <p role="alert" className="px-4 py-2 text-sm text-[var(--color-text)]">{targetError}</p>}
      <div className="sociable-map-summary">
        <span role="status" className="sociable-map-summary-status">
        <span className="sociable-map-legend" aria-hidden="true" />
        {isLoading ? 'Loading event pins…' : suppliedEvents === undefined && remote.error ? remote.events.length ? 'Could not refresh event pins. Showing the last loaded events.' : 'Could not load event pins. Move the map to retry.' : pinCount ? `${pinCount} event${pinCount === 1 ? '' : 's'} on the map` : suppliedEvents === undefined && remote.refreshing ? 'Finding events in this area…' : hasDateFilter ? 'No events in this date range. Try other dates or Show all.' : 'No events with a map location yet. Check back soon.'}
        </span>
        {isPreview && <span className="text-[10px] text-[var(--color-muted)]">Test data</span>}
        <button type="button" className="sociable-map-list-toggle" disabled={!pinCount} aria-expanded={isEventListOpen && pinCount > 0} aria-controls="map-event-list" onClick={() => setIsEventListOpen((open) => !open)}>{isEventListOpen && pinCount > 0 ? 'Hide events' : 'View events'}</button>
        <div className="sociable-map-filter-anchor">
        <button ref={filterButtonRef} type="button" className="sociable-map-filter-toggle" aria-label="Filter dates" aria-expanded={isDateFilterOpen} aria-controls="map-date-filter" data-active={hasDateFilter || undefined} onClick={() => setIsDateFilterOpen((open) => !open)}>
          <SlidersHorizontal size={14} aria-hidden="true" /><span>Filter</span>{hasDateFilter && <span className="sociable-map-filter-dot" aria-label="Date filter active" />}
        </button>
          {isDateFilterOpen && <DateFilterPopover from={fromDate} to={toDate} today={today} onClose={closeDateFilter} onApply={(from, to) => { setFromDate(from); setToDate(to); closeDateFilter(); }} />}
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
      {isEventListOpen && pinCount > 0 && <div id="map-event-list" className="sociable-map-event-list" role="region" aria-label="Events on the map">
        <ul>{mapEvents.map((event, index) => <li key={`${event.id ?? 'event'}-${index}`}>
          <div><strong>{event.title || 'Untitled event'}</strong><span>{event.venue || event.location || event.city || 'Map location'}</span></div>
          <button type="button" aria-label={`View ${event.title || 'event'} on map`} onClick={() => {
            setIsEventListOpen(false);
            // Reopen the chosen event once movement replaces the viewport's pins.
            setPendingFocus(event.id);
            showEvent(event);
          }}>View on map</button>
        </li>)}</ul>
      </div>}
      {eventPopups}
      <div
        ref={containerRef}
        role="region"
        aria-label="Interactive map. Use arrow keys to pan and plus or minus to zoom."
        className="sociable-map relative z-0 min-h-0 w-full flex-1"
      />
      </div>
    </section>
  );
}

const EMPTY_EVENTS = [];
