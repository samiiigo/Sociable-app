import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { formatEventDate, formatEventTime, formatShortLocation } from '../../lib/format';

function coordinateNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return NaN;
  return Number(value.trim());
}

export function normalizeMapCoordinates(event) {
  const latitude = coordinateNumber(event?.latitude);
  const longitude = coordinateNumber(event?.longitude);
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? [latitude, longitude] : null;
}

export function hasMapCoordinates(event) {
  return normalizeMapCoordinates(event) !== null;
}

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
export function useEventMapPins(mapRef, events, onViewDetails) {
  const [popups, setPopups] = useState([]);
  const [selected, setSelected] = useState({});
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    const groups = new Map();
    events.filter(hasMapCoordinates).forEach((event) => {
      const key = normalizeMapCoordinates(event).join(',');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    });
    const entries = [...groups].map(([key, items]) => {
      const event = items[0];
      const container = document.createElement('div');
      const label = items.length === 1 ? `Show details for ${event.title || 'event'}` : `Show ${items.length} events at ${formatShortLocation(event) || 'this location'}`;
      const marker = L.marker(normalizeMapCoordinates(event), {
        icon: eventIcon(items.length), title: label, keyboard: true, riseOnHover: true,
      }).addTo(layer);
      marker.getElement()?.setAttribute('aria-label', label);
      marker.bindPopup(container, {
        className: 'sociable-event-popup', maxWidth: 300, minWidth: 220,
        autoPanPadding: [20, 20], keepInView: true,
      });
      marker.on('popupopen', () => {
        marker.getElement()?.classList.add('is-selected');
        marker.setZIndexOffset(1000);
      });
      marker.on('popupclose', () => {
        marker.getElement()?.classList.remove('is-selected');
        marker.setZIndexOffset(0);
      });
      return { items, container, key, marker };
    });
    setSelected({});
    setPopups(entries);
    return () => { layer.clearLayers(); layer.remove(); };
  }, [mapRef, events]);

  useEffect(() => {
    popups.forEach(({ marker }) => {
      if (marker.isPopupOpen()) marker.getPopup().update();
    });
  }, [popups, selected, onViewDetails]);

  function showEvent(event) {
    const entry = popups.find(({ items }) => items.includes(event));
    if (!entry) return;
    setSelected((previous) => ({ ...previous, [entry.key]: entry.items.indexOf(event) }));
    mapRef.current?.setView(normalizeMapCoordinates(event), 16);
    entry.marker.openPopup();
    entry.marker.getElement()?.focus({ preventScroll: true });
  }

  return {
    showEvent,
    popups: popups.map(({ items, container, key }) => {
      const index = Math.min(selected[key] ?? 0, items.length - 1);
      const change = (step) => setSelected((previous) => ({ ...previous, [key]: (index + step + items.length) % items.length }));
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
