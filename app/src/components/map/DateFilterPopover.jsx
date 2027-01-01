import { useEffect, useRef, useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { localDay } from './mapDateFilter.jsx';

export function DateFilterPopover({ from, to, today, onApply, onClose }) {
  const [start, setStart] = useState(from || today);
  const [end, setEnd] = useState(to);
  const panelRef = useRef(null);
  const error = start < today || (end && end < today)
    ? 'Choose today or a future date.'
    : end && end < start ? 'End date must be on or after the start date.' : '';

  useEffect(() => {
    panelRef.current?.querySelector('button')?.focus();
    const dismiss = (event) => {
      if (!panelRef.current?.parentElement?.contains(event.target)) onClose();
    };
    const escape = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [onClose]);

  function endFor(days) {
    if (days == null) return '';
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() + days);
    return localDay(date);
  }
  function preset(days) {
    setStart(today);
    setEnd(endFor(days));
  }

  return <section ref={panelRef} id="map-date-filter" className="sociable-date-popover" role="dialog" aria-label="Filter events by date">
    <header><div><CalendarDays size={17} aria-hidden="true" /><h2>Event dates</h2></div><button type="button" onClick={onClose} aria-label="Close date filter"><X size={17} /></button></header>
    <p className="sociable-date-intro">Find something that fits your schedule.</p>
    <div className="sociable-date-presets" aria-label="Quick date ranges">
      {[[null, 'Show all'], [0, 'Today'], [6, 'Next 7 days']].map(([days, label]) => <button key={label} type="button" aria-pressed={start === today && end === endFor(days)} onClick={() => preset(days)}>{label}</button>)}
    </div>
    <div className="sociable-date-fields">
      <label>From<input type="date" value={start} min={today} aria-invalid={Boolean(error)} aria-describedby={error ? 'map-date-error' : undefined} onChange={(event) => setStart(event.target.value || today)} /></label>
      <label>To <span>(optional)</span><input aria-label="To" type="date" value={end} min={start > today ? start : today} aria-invalid={Boolean(error)} aria-describedby={error ? 'map-date-error' : 'map-date-hint'} onChange={(event) => setEnd(event.target.value)} /></label>
    </div>
    {error ? <p id="map-date-error" role="alert" className="sociable-date-error">{error}</p> : <p id="map-date-hint" className="sociable-date-hint">{end ? 'Includes both selected dates.' : 'No end date — see all events from your start date.'}</p>}
    <footer><button type="button" onClick={onClose}>Cancel</button><button type="button" className="sociable-date-apply" disabled={Boolean(error)} onClick={() => onApply(start, end)}>Apply dates</button></footer>
  </section>;
}
