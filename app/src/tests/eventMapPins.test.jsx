import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { MapView } from '../components/map/MapView';
import { EventMapCard, hasMapCoordinates, normalizeMapCoordinates } from '../components/map/EventMapPins';
import { mockEvents } from './fixtures/mapEvents';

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
    render(<MemoryRouter><MapView /></MemoryRouter>);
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
