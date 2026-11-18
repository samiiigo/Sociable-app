import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { formatEventDate, formatEventTime, formatShortLocation } from '../../lib/format';
import { hasMapCoordinates, normalizeMapCoordinates } from '../../lib/eventLocation';
export { hasMapCoordinates, normalizeMapCoordinates } from '../../lib/eventLocation';

function eventIcon(count) {
  return L.divIcon({
    className: 'sociable-event-icon',
    html: count > 1
      ? `<span class="sociable-event-pin"><span class="sociable-event-pin-count">${count}</span></span>`
      : '<span class="sociable-event-pin"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 11h16m-11 5h6"/></svg></span>',
    iconSize: [44, 52], iconAnchor: [22, 50], popupAnchor: [0, -46],
  });
}

export function EventMapCard({ event, onViewDetails }) {
  return <article className="sociable-event-card" aria-label={event.title || 'Event details'}>
    <span className="sociable-event-category">{event.category || 'Event'}</span>
    <h2>{event.title || 'Untitled event'}</h2>
    <div className="sociable-event-meta"><Calendar size={15} aria-hidden="true" /><span>{event.starts_at ? formatEventDate(event.starts_at) : 'Date to be announced'}</span></div>
    {event.starts_at && <div className="sociable-event-meta"><Clock size={15} aria-hidden="true" /><span>{formatEventTime(event.starts_at)}{event.ends_at ? ` – ${formatEventTime(event.ends_at)}` : ''}</span></div>}
    <div className="sociable-event-meta"><MapPin size={15} aria-hidden="true" /><span>{formatShortLocation(event) || 'Location details coming soon'}</span></div>
    <p className="sociable-event-description">{event.description?.trim() || 'More event details coming soon.'}</p>
    {onViewDetails && <button type="button" className="sociable-event-details-button" onClick={() => onViewDetails(event)}>View event details</button>}
  </article>;
}

// One marker per coordinate pair keeps overlapping events reachable.
export function useEventMapPins(mapRef, events, onViewDetails, clusters = null) {
  const [popups, setPopups] = useState([]);
  const [selected, setSelected] = useState({});
  const [openPopupKey, setOpenPopupKey] = useState(null);
  const entriesRef = useRef(new Map());
  const layerRef = useRef(null);
  const activeEventRef = useRef(null);
  const selectedRef = useRef(selected);
  const reconcilingRef = useRef(false);
  const focusPopupRef = useRef(false);
  selectedRef.current = selected;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layerRef.current = L.layerGroup().addTo(map);
    return () => {
      reconcilingRef.current = true;
      layerRef.current?.clearLayers();
      layerRef.current?.remove();
      layerRef.current = null;
      entriesRef.current.clear();
    };
  }, [mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layer = layerRef.current;
    reconcilingRef.current = true;
    const groups = new Map();
    const clusterPositions = new Map();
    const assigned = new Set();
    const byId = new Map(events.filter(hasMapCoordinates).map((event) => [event.id, event]));
    clusters?.forEach((cluster) => {
      const items = (cluster.eventIds ?? []).map((id) => byId.get(id)).filter(Boolean);
      if (!items.length) return;
      const key = `cluster-${items.map((item) => item.id).sort().join(',')}`;
      groups.set(key, items);
      if (items.length === cluster.eventCount && hasMapCoordinates(cluster)) {
        clusterPositions.set(key, normalizeMapCoordinates(cluster));
      }
      items.forEach((event) => assigned.add(event));
    });
    events.filter((event) => hasMapCoordinates(event) && !assigned.has(event)).forEach((event) => {
      const key = normalizeMapCoordinates(event).join(',');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    });
    const entries = [...groups].map(([key, items]) => {
      const event = items[0];
      const position = clusterPositions.get(key) ?? items.reduce((sum, item) => {
        const [lat, lng] = normalizeMapCoordinates(item);
        return [sum[0] + lat / items.length, sum[1] + lng / items.length];
      }, [0, 0]);
      const existing = entriesRef.current.get(key);
      const label = items.length === 1 ? `Show details for ${event.title || 'event'}` : `Show ${items.length} events at ${formatShortLocation(event) || 'this location'}`;
      if (existing) {
        if (existing.items.length !== items.length) existing.marker.setIcon(eventIcon(items.length));
        existing.items = items;
        if (!existing.marker.getLatLng().equals(L.latLng(position))) existing.marker.setLatLng(position);
        existing.marker.options.title = label;
        existing.marker.getElement()?.setAttribute('title', label);
        existing.marker.getElement()?.setAttribute('aria-label', label);
        return existing;
      }
      const container = document.createElement('div');
      const marker = L.marker(position, {
        icon: eventIcon(items.length), title: label, keyboard: true, riseOnHover: true,
      }).addTo(layer);
      marker.getElement()?.setAttribute('aria-label', label);
      marker.bindPopup(container, {
        className: 'sociable-event-popup', maxWidth: 300, minWidth: 220,
        autoPanPadding: [20, 20], keepInView: false,
      });
      const entry = { items, container, key, marker };
      marker.on('popupopen', () => {
        setOpenPopupKey(key);
        const index = Math.min(selectedRef.current[key] ?? 0, entry.items.length - 1);
        activeEventRef.current = entry.items[index]?.id ?? null;
        marker.getElement()?.classList.add('is-selected');
        marker.setZIndexOffset(1000);
      });
      marker.on('popupclose', () => {
        if (!reconcilingRef.current) {
          activeEventRef.current = null;
          setOpenPopupKey((current) => current === key ? null : current);
        }
        marker.getElement()?.classList.remove('is-selected');
        marker.setZIndexOffset(0);
      });
      return entry;
    });
    const nextEntries = new Map(entries.map((entry) => [entry.key, entry]));
    entriesRef.current.forEach((entry, key) => {
      if (!nextEntries.has(key)) layer.removeLayer(entry.marker);
    });
    entriesRef.current = nextEntries;
    reconcilingRef.current = false;
    const active = entries.find(({ items }) => items.some((item) => item.id === activeEventRef.current));
    if (active) {
      const index = active.items.findIndex((item) => item.id === activeEventRef.current);
      setSelected((previous) => previous[active.key] === index ? previous : { ...previous, [active.key]: index });
    } else {
      activeEventRef.current = null;
    }
    setPopups(entries);
  }, [mapRef, events, clusters]);

  useLayoutEffect(() => {
    popups.forEach(({ marker, items }) => {
      if (items.some((item) => item.id === activeEventRef.current) && !marker.isPopupOpen()) {
        marker.openPopup();
        if (focusPopupRef.current) {
          marker.getElement()?.focus({ preventScroll: true });
          focusPopupRef.current = false;
        }
      } else if (marker.isPopupOpen()) {
        marker.getPopup().update();
      }
    });
  }, [popups, selected, onViewDetails, openPopupKey]);

  function showEvent(event) {
    const entry = popups.find(({ items }) => items.includes(event));
    if (!entry) return false;
    mapRef.current?.closePopup();
    mapRef.current?.setView(normalizeMapCoordinates(event), 16, { animate: false });
    entry.marker.setLatLng(normalizeMapCoordinates(event));
    activeEventRef.current = event.id;
    focusPopupRef.current = true;
    setSelected((previous) => ({ ...previous, [entry.key]: entry.items.indexOf(event) }));
    return true;
  }

  return {
    showEvent,
    // Hidden cards can be expensive to format and render on mobile. Mount only
    // the open popup, then let the layout effect measure its committed content.
    popups: popups.filter(({ key }) => key === openPopupKey).map(({ items, container, key }) => {
      const index = Math.min(selected[key] ?? 0, items.length - 1);
      const change = (step) => {
        const next = (index + step + items.length) % items.length;
        activeEventRef.current = items[next].id;
        setSelected((previous) => ({ ...previous, [key]: next }));
      };
      return createPortal(<>
        {items.length > 1 && <nav className="sociable-event-pager" aria-label="Events at this location">
          <button type="button" onClick={() => change(-1)} aria-label="Previous event">←</button>
          <span aria-live="polite">{index + 1} of {items.length} events</span>
          <button type="button" onClick={() => change(1)} aria-label="Next event">→</button>
        </nav>}
        <EventMapCard event={items[index]} onViewDetails={onViewDetails} />
      </>, container, key);
    }),
  };
}
