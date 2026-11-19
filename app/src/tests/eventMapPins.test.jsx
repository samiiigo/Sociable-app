import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { MapView as MapViewComponent } from '../components/map/MapView';
import { useGeolocation } from '../hooks/useGeolocation';
import { EventMapCard, hasMapCoordinates, normalizeMapCoordinates } from '../components/map/EventMapPins';
import { mockEvents, mapPreviewEvents } from './fixtures/mapEvents';
import { localDay } from '../components/map/mapDateFilter.jsx';

function MapView(props) {
  const geolocation = useGeolocation();
  return <MapViewComponent {...props} geolocation={geolocation} />;
}

function applyAndReopen() {
  fireEvent.click(screen.getByRole('button', { name: 'Apply dates' }));
  fireEvent.click(screen.getByRole('button', { name: 'Filter dates' }));
}

function SelectedEventPage() {
  const { eventId } = useParams();
  return <h1>Selected event {eventId}</h1>;
}

vi.mock('../hooks/useGeolocation', () => ({
  useGeolocation: () => ({ status: 'idle', coordinates: null }),
}));

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('map event locations', () => {
  it('accepts zero coordinates and rejects missing, nonnumeric, and out-of-range positions', () => {
    expect(hasMapCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
    for (const coords of [null, {}, { latitude: null, longitude: 0 },
      { latitude: '', longitude: 0 }, { latitude: '   ', longitude: 0 },
      { latitude: false, longitude: 0 }, { latitude: [], longitude: 0 },
      { latitude: 'invalid', longitude: 0 }, { latitude: 'Infinity', longitude: 0 },
      { latitude: '91', longitude: 0 }, { latitude: 91, longitude: 0 },
      { latitude: 0, longitude: -181 }, { latitude: NaN, longitude: Infinity }]) {
      expect(hasMapCoordinates(coords)).toBe(false);
    }
    expect(mockEvents.every(hasMapCoordinates)).toBe(true);
  });

  it('normalizes numeric strings without mutating event data', () => {
    const event = { latitude: ' 29.88 ', longitude: '-97.9400' };
    expect(normalizeMapCoordinates(event)).toEqual([29.88, -97.94]);
    expect(normalizeMapCoordinates({ latitude: '0', longitude: '0' })).toEqual([0, 0]);
    expect(event.latitude).toBe(' 29.88 ');
  });
});

describe('map event card', () => {
  it('opens the selected event through the details button', () => {
    const onViewDetails = vi.fn();
    render(<EventMapCard event={mockEvents[0]} onViewDetails={onViewDetails} />);
    fireEvent.click(screen.getByRole('button', { name: /View event details/ }));
    expect(onViewDetails).toHaveBeenCalledWith(mockEvents[0]);
  });

  it('shows event details and venue from the supplied event', () => {
    render(<EventMapCard event={mockEvents[0]} />);
    expect(screen.getByRole('heading', { name: 'TXSTHack Kickoff' })).toBeInTheDocument();
    expect(screen.getByText('Tech')).toBeInTheDocument();
    expect(screen.getByText(/Innovation Lab/)).toBeInTheDocument();
    expect(screen.getByText(mockEvents[0].description)).toBeInTheDocument();
  });

  it('handles missing event metadata', () => {
    render(<EventMapCard event={{ title: 'New event' }} />);
    expect(screen.getByText('Date to be announced')).toBeInTheDocument();
    expect(screen.getByText('Location details coming soon')).toBeInTheDocument();
    expect(screen.getByText('More event details coming soon.')).toBeInTheDocument();
  });
});

describe('interactive event pins', () => {
  it('discards draft dates on Cancel, Escape, or an outside click', () => {
    render(<MemoryRouter><MapView events={mapPreviewEvents} /></MemoryRouter>);
    const toggle = screen.getByRole('button', { name: 'Filter dates' });
    for (const dismiss of [
      () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })),
      () => fireEvent.keyDown(document, { key: 'Escape' }),
      () => fireEvent.pointerDown(document.body),
    ]) {
      fireEvent.click(toggle);
      fireEvent.click(screen.getByRole('button', { name: 'Today' }));
      expect(screen.getByText('8 events on the map')).toBeInTheDocument();
      dismiss();
      expect(screen.queryByRole('dialog', { name: 'Filter events by date' })).not.toBeInTheDocument();
      expect(toggle).toHaveFocus();
      fireEvent.click(toggle);
      expect(screen.getByLabelText('To')).toHaveValue('');
      fireEvent.click(screen.getByRole('button', { name: 'Close date filter' }));
    }
  });

  it('defaults to today with an open end and places the compact panel below its toggle', () => {
    render(<MemoryRouter><MapView events={mapPreviewEvents} /></MemoryRouter>);
    expect(screen.getByText('8 events on the map')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Filter dates' });
    fireEvent.click(toggle);
    const panel = screen.getByRole('dialog', { name: 'Filter events by date' });
    expect(toggle.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByLabelText('From')).toHaveValue(localDay(new Date()));
    expect(screen.getByLabelText('To')).toHaveValue('');
    expect(screen.getByText(/No end date/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('To'), { target: { value: localDay(new Date()) } });
    expect(screen.getByText('8 events on the map')).toBeInTheDocument();
    applyAndReopen();
    expect(screen.getByText('2 events on the map')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '' } });
    const future = new Date();
    future.setDate(future.getDate() + 2);
    fireEvent.change(screen.getByLabelText('From'), { target: { value: localDay(future) } });
    applyAndReopen();
    expect(screen.getByText('4 events on the map')).toBeInTheDocument();
    expect(screen.getByLabelText('To')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    applyAndReopen();
    expect(screen.getByText('8 events on the map')).toBeInTheDocument();
  });

  it('hides ended events even with Show all and removes ongoing events when they end', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
    let unmount;
    try {
      const events = [
        { ...mockEvents[0], id: 'ended', title: 'Ended event', starts_at: '2026-11-15T10:00:00Z', ends_at: '2026-11-15T11:00:00Z' },
        { ...mockEvents[0], id: 'ongoing', title: 'Ongoing event', starts_at: '2026-11-14T10:00:00Z', ends_at: '2026-11-15T12:01:00Z' },
        { ...mockEvents[0], id: 'future', title: 'Future event' },
      ];
      ({ unmount } = render(<MemoryRouter><MapView events={events} /></MemoryRouter>));
      expect(screen.getByText('2 events on the map')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Filter dates' }));
      fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    applyAndReopen();
      fireEvent.click(screen.getByRole('button', { name: 'View events' }));
      expect(screen.queryByRole('button', { name: 'View Ended event on map' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'View Ongoing event on map' })).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(60000));
      expect(screen.getByText('1 event on the map')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'View Ongoing event on map' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'View Future event on map' })).toBeInTheDocument();
    } finally {
      unmount?.();
      vi.useRealTimers();
    }
  });

  it('prevents past dates and keeps the compact filter beside the map summary', () => {
    render(<MemoryRouter><MapView events={mockEvents} /></MemoryRouter>);
    const filter = screen.getByRole('button', { name: 'Filter dates' });
    expect(filter.closest('.sociable-map-summary')).not.toBeNull();
    fireEvent.click(filter);
    const from = screen.getByLabelText('From');
    const to = screen.getByLabelText('To');
    const date = new Date();
    const day = (value) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    expect(from).toHaveAttribute('min', day(date));
    expect(to).toHaveAttribute('min', day(date));
    date.setDate(date.getDate() - 1);
    fireEvent.change(from, { target: { value: day(date) } });
    expect(from).toHaveValue(day(date));
    expect(screen.getByRole('button', { name: 'Apply dates' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Choose today or a future date.');
    fireEvent.change(to, { target: { value: day(date) } });
    expect(to).toHaveValue(day(date));
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    applyAndReopen();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('From')).toHaveValue(day(new Date()));
  });

  it('filters grouped pins and the list by calendar date and restores all events', () => {
    const first = mockEvents[0];
    const second = { ...first, id: 'later', title: 'Later workshop', event_date: '2099-06-03', starts_at: '2099-06-03T12:00:00', ends_at: '2099-06-03T14:00:00' };
    render(<MemoryRouter><MapView events={[first, second]} /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /Show 2 events at/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filter dates' }));
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2099-06-03' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2099-06-03' } });
    applyAndReopen();
    expect(screen.getByText('1 event on the map')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show 2 events at/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View events' }));
    expect(screen.getByRole('button', { name: 'View Later workshop on map' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `View ${first.title} on map` })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2099-06-04' } });
    expect(screen.getByRole('alert')).toHaveTextContent('End date must be');
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2099-06-04' } });
    applyAndReopen();
    expect(screen.getByText(/No events in this date range/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    applyAndReopen();
    expect(screen.getByLabelText('From')).toHaveValue(localDay(new Date()));
    expect(screen.getByLabelText('To')).toHaveValue('');
    expect(screen.getByText('2 events on the map')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show 2 events at/ })).toBeInTheDocument();
  });

  it('groups equivalent numeric strings and numbers without rebuilding pins on unrelated renders', () => {
    const events = [mockEvents[0], {
      ...mockEvents[0], id: 'string-coordinates', title: 'String coordinates',
      latitude: ' 29.8800 ', longitude: '-97.9400',
    }];
    const { rerender } = render(<MemoryRouter><MapView events={events} /></MemoryRouter>);
    const pin = screen.getByRole('button', { name: /Show 2 events at/ });
    fireEvent.click(pin);
    fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
    expect(screen.getByRole('heading', { name: 'String coordinates' })).toBeInTheDocument();
    rerender(<MemoryRouter><MapView events={events} isPreview /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /Show 2 events at/ })).toBe(pin);
    expect(screen.getByRole('heading', { name: 'String coordinates' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View events' }));
    fireEvent.click(screen.getByRole('button', { name: 'View String coordinates on map' }));
    expect(screen.getByRole('heading', { name: 'String coordinates' })).toBeInTheDocument();
  });

  it('groups colocated events and cycles forward and backward', () => {
    const first = mockEvents[0];
    const second = { ...first, id: 'second', title: 'Evening market' };
    render(<MemoryRouter><MapView events={[first, second]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Show 2 events at/ }));
    expect(screen.getByText('1 of 2 events')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
    expect(screen.getByRole('heading', { name: second.title })).toBeInTheDocument();
    expect(screen.getByText('2 of 2 events')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
    expect(screen.getByRole('heading', { name: first.title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous event' }));
    expect(screen.getByRole('heading', { name: second.title })).toBeInTheDocument();
  });

  it('opens the chosen colocated event from the event list', () => {
    const first = mockEvents[0];
    const second = { ...first, id: 'second', title: 'Evening market' };
    render(<MemoryRouter><MapView events={[first, second]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'View events' }));
    expect(screen.getByRole('region', { name: 'Events on the map' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View Evening market on map' }));
    expect(screen.queryByRole('region', { name: 'Events on the map' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Evening market' })).toBeInTheDocument();
    expect(screen.getByText('2 of 2 events')).toBeInTheDocument();
  });

  it('navigates to the selected event on the Events page', () => {
    const event = mockEvents[0];
    render(<MemoryRouter initialEntries={['/map']}><Routes>
      <Route path="/map" element={<MapView events={[event]} />} />
      <Route path="/events/:eventId" element={<SelectedEventPage />} />
    </Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Show details for TXSTHack Kickoff' }));
    fireEvent.click(screen.getByRole('button', { name: /View event details/ }));
    expect(screen.getByRole('heading', { name: `Selected event ${mockEvents[0].id}` })).toBeInTheDocument();
  });

  it('starts empty without mock pins or a preview label', () => {
    render(<MemoryRouter><MapView events={[]} /></MemoryRouter>);
    expect(screen.getByText(/No events with a map location yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show details for/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View events' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Sample events|Design preview/)).not.toBeInTheDocument();
  });

  it('opens event details on click and removes old pins when events change', () => {
    const { rerender } = render(<MemoryRouter><MapView events={mockEvents} /></MemoryRouter>);
    const pin = screen.getByRole('button', { name: 'Show details for TXSTHack Kickoff' });
    expect(screen.queryByRole('heading', { name: 'TXSTHack Kickoff' })).not.toBeInTheDocument();
    fireEvent.click(pin);
    expect(screen.getByRole('heading', { name: 'TXSTHack Kickoff' })).toBeInTheDocument();
    expect(pin).toHaveClass('is-selected');
    fireEvent.click(screen.getByRole('button', { name: 'Close popup' }));
    expect(screen.queryByRole('heading', { name: 'TXSTHack Kickoff' })).not.toBeInTheDocument();
    rerender(<MemoryRouter><MapView events={[]} /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: /Show details for/ })).not.toBeInTheDocument();
    expect(screen.getByText(/No events with a map location yet/)).toBeInTheDocument();
  });
});
