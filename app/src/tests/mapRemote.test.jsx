import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import L from 'leaflet';
import { MapView } from '../components/map/MapView';
import { getMapData, getEventById } from '../services/eventService';

vi.mock('../services/eventService', () => ({ getMapData: vi.fn(), getEventById: vi.fn() }));

it('restores a saved viewport without recentering on the unchanged location fix', () => {
  const coordinates = { latitude: 29.88, longitude: -97.94 };
  const geolocation = { status: 'success', coordinates };
  const mapSession = { current: null };
  const element = () => <MemoryRouter><MapView events={[]} geolocation={geolocation} mapSession={mapSession} /></MemoryRouter>;
  const first = render(element());
  act(() => map.setView([30, -98], 18, { animate: false }));
  first.unmount();
  const second = render(element());
  expect(map.getZoom()).toBe(18);
  expect(map.getCenter().equals([30, -98])).toBe(true);
  expect(screen.getByLabelText('You are here')).toBeInTheDocument();
  const newFix = { latitude: 31, longitude: -99 };
  second.rerender(<MemoryRouter><MapView events={[]} geolocation={{ status: 'success', coordinates: newFix }} mapSession={mapSession} /></MemoryRouter>);
  expect(map.getZoom()).toBe(14);
  expect(map.getCenter().equals([31, -99])).toBe(true);
});

const event = (id, latitude, date = '2099-06-02') => ({
  id, title: id, latitude, longitude: -97.94, event_date: date,
});
let map;
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const createMap = L.map;
  vi.spyOn(L, 'map').mockImplementation((...args) => (map = createMap(...args)));
  getMapData.mockReset();
  getEventById.mockReset();
});

it('debounces rapid movement into a single request for the final viewport', async () => {
  vi.useFakeTimers();
  await openMap({ events: [], clusters: [] });
  const bounds = vi.spyOn(map, 'getBounds');
  getMapData.mockResolvedValue({ events: [], clusters: [] });
  for (let i = 0; i < 3; i++) {
    bounds.mockReturnValue(L.latLngBounds([30 + i, -99], [31 + i, -98]));
    act(() => { map.fire('movestart'); map.fire('moveend'); vi.advanceTimersByTime(100); });
  }
  expect(getMapData).toHaveBeenCalledTimes(1);
  await act(async () => { vi.advanceTimersByTime(100); });
  expect(getMapData).toHaveBeenCalledTimes(2);
  expect(getMapData.mock.calls[1][0]).toMatchObject({ minLatitude: 32, maxLatitude: 33 });
});

it('refreshes quietly every minute and cleans up requests, timers, and map listeners on unmount', async () => {
  vi.useFakeTimers();
  getMapData.mockResolvedValue({ events: [event('stay', 29.88)], clusters: [] });
  let view;
  await act(async () => { view = render(<MemoryRouter><MapView geolocation={{ status: 'idle', coordinates: null }} /></MemoryRouter>); });
  vi.spyOn(map, 'getBounds').mockReturnValue(L.latLngBounds([29, -99], [30, -97]));
  const pin = screen.getByRole('button', { name: 'Show details for stay' });
  await act(async () => { vi.advanceTimersByTime(60_200); });
  expect(getMapData).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('button', { name: 'Show details for stay' })).toBe(pin);
  expect(screen.queryByText('Loading event pins…')).not.toBeInTheDocument();
  getMapData.mockImplementation(() => new Promise(() => {}));
  act(() => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  const signal = getMapData.mock.calls.at(-1)[1].signal;
  const removeListener = vi.spyOn(map, 'off');
  view.unmount();
  expect(signal.aborted).toBe(true);
  expect(removeListener).toHaveBeenCalledWith('moveend', expect.any(Function));
  expect(removeListener).toHaveBeenCalledWith('move', expect.any(Function));
  expect(removeListener).toHaveBeenCalledWith('movestart', expect.any(Function));
  act(() => { vi.advanceTimersByTime(120_000); });
  expect(getMapData).toHaveBeenCalledTimes(3);
});

it('keeps visible pins and the open card after a refresh failure, then recovers', async () => {
  vi.useFakeTimers();
  await openMap({ events: [event('stay', 29.88)], clusters: [] });
  vi.spyOn(map, 'getBounds').mockReturnValue(L.latLngBounds([29, -99], [30, -97]));
  const pin = screen.getByRole('button', { name: 'Show details for stay' });
  fireEvent.click(pin);
  getMapData.mockRejectedValueOnce(new Error('offline'));
  await act(async () => { map.fire('movestart'); map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.getByRole('button', { name: 'Show details for stay' })).toBe(pin);
  expect(screen.getByRole('heading', { name: 'stay' })).toBeInTheDocument();
  expect(screen.getByText(/Could not refresh event pins/)).toBeInTheDocument();
  getMapData.mockResolvedValueOnce({ events: [event('stay', 29.88)], clusters: [] });
  await act(async () => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.queryByText(/Could not refresh/)).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'stay' })).toBeInTheDocument();
});

it('opens a direct-linked event after its viewport data loads without recentering repeatedly', async () => {
  vi.useFakeTimers();
  const target = event('linked', 32);
  getEventById.mockResolvedValue(target);
  getMapData.mockResolvedValue({ events: [target], clusters: [] });
  await act(async () => {
    render(<MemoryRouter initialEntries={['/map?event=linked']}><MapView geolocation={{ status: 'idle', coordinates: null }} /></MemoryRouter>);
  });
  await act(async () => { vi.advanceTimersByTime(200); });
  expect(screen.getByRole('heading', { name: 'linked' })).toBeInTheDocument();
  expect(map.getCenter().lat).toBeCloseTo(32);
  expect(map.getZoom()).toBe(16);
  expect(getEventById).toHaveBeenCalledTimes(1);
  const calls = getMapData.mock.calls.length;
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(getMapData).toHaveBeenCalledTimes(calls);
});

it.each([
  ['missing', null],
  ['invalid coordinates', { ...event('linked', 32), longitude: null }],
])('shows a location message for a direct-linked event with %s', async (_label, target) => {
  getEventById.mockResolvedValue(target);
  getMapData.mockResolvedValue({ events: [], clusters: [] });
  await act(async () => {
    render(<MemoryRouter initialEntries={['/map?event=linked']}><MapView geolocation={{ status: 'idle', coordinates: null }} /></MemoryRouter>);
  });
  expect(screen.getByRole('alert')).toHaveTextContent('This event does not have a map location available.');
  expect(map.getZoom()).toBe(13);
});

it('reports a failed direct-event lookup without breaking normal map loading', async () => {
  getEventById.mockRejectedValue(new Error('offline'));
  getMapData.mockResolvedValue({ events: [event('available', 29.88)], clusters: [] });
  await act(async () => {
    render(<MemoryRouter initialEntries={['/map?event=linked']}><MapView geolocation={{ status: 'idle', coordinates: null }} /></MemoryRouter>);
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Could not locate this event. Please try again.');
  expect(screen.getByRole('button', { name: 'Show details for available' })).toBeInTheDocument();
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function openMap(data) {
  getMapData.mockResolvedValueOnce(data);
  await act(async () => {
    render(<MemoryRouter><MapView geolocation={{ status: 'idle', coordinates: null }} /></MemoryRouter>);
  });
}

function positions() {
  const result = [];
  map.eachLayer((layer) => { if (layer instanceof L.Marker) result.push(layer.getLatLng().lat); });
  return result;
}

it('recomputes cluster labels and positions after date filtering, then removes empty clusters', async () => {
  const events = [event('first', 29.88), event('second', 29.9), event('later', 30, '2099-06-03'), event('past', 31, '2000-01-01')];
  await openMap({ events, clusters: [{ latitude: 30.5, longitude: -97.94, eventCount: 4, eventIds: events.map(({ id }) => id) }] });
  expect(screen.getByRole('button', { name: /Show 3 events/ })).toBeInTheDocument();
  expect(positions()[0]).toBeCloseTo((29.88 + 29.9 + 30) / 3);
  fireEvent.click(screen.getByRole('button', { name: 'Filter dates' }));
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2099-06-02' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2099-06-02' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply dates' }));
  expect(screen.getByRole('button', { name: /Show 2 events/ })).toBeInTheDocument();
  expect(positions()[0]).toBeCloseTo(29.89);
  fireEvent.click(screen.getByRole('button', { name: 'Filter dates' }));
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2099-06-04' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2099-06-04' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply dates' }));
  expect(positions()).toEqual([]);
});

it('uses a singleton event position and ignores duplicate cluster membership', async () => {
  await openMap({ events: [event('only', 29.88)], clusters: [
    { latitude: 30, longitude: -97.94, eventCount: 1, eventIds: ['only', 'only'] },
    { latitude: 31, longitude: -97.94, eventCount: 1, eventIds: ['only'] },
  ] });
  expect(screen.getAllByRole('button', { name: 'Show details for only' })).toHaveLength(1);
  expect(positions()).toEqual([29.88]);
});

it('opens the selected event after recentering refreshes and replaces its pin', async () => {
  vi.useFakeTimers();
  await openMap({ events: [event('chosen', 29.88)], clusters: [] });
  let finishRefresh;
  getMapData.mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve; }));
  fireEvent.click(screen.getByRole('button', { name: 'View events' }));
  fireEvent.click(screen.getByRole('button', { name: 'View chosen on map' }));
  await act(async () => { vi.advanceTimersByTime(200); });
  await act(async () => { finishRefresh({ events: [event('chosen', 29.88)], clusters: [] }); });
  expect(screen.getByRole('heading', { name: 'chosen' })).toBeInTheDocument();
});

it('keeps a closer zoom when selecting an event', async () => {
  vi.useFakeTimers();
  const data = { events: [event('close', 29.88)], clusters: [] };
  await openMap(data);
  getMapData.mockResolvedValue(data);
  await act(async () => {
    map.setView([29.88, -97.94], 18, { animate: false });
    vi.advanceTimersByTime(200);
  });
  fireEvent.click(screen.getByRole('button', { name: 'View events' }));
  fireEvent.click(screen.getByRole('button', { name: 'View close on map' }));
  expect(map.getZoom()).toBe(18);
  expect(screen.getByRole('heading', { name: 'close' })).toBeInTheDocument();
});

it('keeps the card through dragging and refresh without retaining its stale pin, then dismisses outside', async () => {
  vi.useFakeTimers();
  await openMap({ events: [event('selected', 29.88)], clusters: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Show details for selected' }));
  expect(screen.getByRole('heading', { name: 'selected' })).toBeInTheDocument();
  getMapData.mockResolvedValueOnce({ events: [event('other', 30)], clusters: [] });
  act(() => { map.fire('movestart'); map.fire('move'); });
  expect(screen.getByRole('heading', { name: 'selected' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Show details for selected' })).not.toBeInTheDocument();
  await act(async () => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.getByRole('heading', { name: 'selected' })).toBeInTheDocument();
  fireEvent.pointerDown(screen.getByRole('heading', { name: 'selected' }));
  expect(screen.getByRole('heading', { name: 'selected' })).toBeInTheDocument();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('heading', { name: 'selected' })).not.toBeInTheDocument();
});

it('does not pull the viewport back when an open card updates or its pin is replaced', async () => {
  vi.useFakeTimers();
  const data = { events: [event('selected', 29.88)], clusters: [] };
  await openMap(data);
  const panBy = vi.spyOn(map, 'panBy');
  fireEvent.click(screen.getByRole('button', { name: 'Show details for selected' }));
  expect(panBy).not.toHaveBeenCalled();
  getMapData.mockResolvedValueOnce({
    events: [event('selected', 29.88)],
    clusters: [{ latitude: 29.88, longitude: -97.94, eventCount: 1, eventIds: ['selected'] }],
  });
  await act(async () => {
    map.setView([32, -100], 14, { animate: false });
    vi.advanceTimersByTime(200);
  });
  expect(screen.getByRole('heading', { name: 'selected' })).toBeInTheDocument();
  expect(map.getCenter().lat).toBeCloseTo(32);
  expect(map.getCenter().lng).toBeCloseTo(-100);
  expect(panBy).not.toHaveBeenCalled();
});

it('clears old pins on movement and ignores an aborted response while the new viewport loads', async () => {
  vi.useFakeTimers();
  await openMap({ events: [event('old', 29.88)], clusters: [] });
  let resolveStale;
  getMapData.mockImplementationOnce(() => new Promise((resolve) => { resolveStale = resolve; }));
  act(() => { map.fire('movestart'); map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.queryByRole('button', { name: 'Show details for old' })).not.toBeInTheDocument();
  expect(screen.getByText('Finding events in this area…')).toBeInTheDocument();
  getMapData.mockRejectedValueOnce(new Error('offline'));
  act(() => { map.fire('movestart'); map.fire('moveend'); });
  await act(async () => { resolveStale({ events: [event('stale', 30)], clusters: [] }); vi.advanceTimersByTime(200); });
  expect(positions()).toEqual([]);
  expect(screen.getByText('Could not load event pins. Move the map to retry.')).toBeInTheDocument();
  getMapData.mockResolvedValueOnce({ events: [event('new', 30)], clusters: [] });
  await act(async () => { map.fire('movestart'); map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.getByRole('button', { name: 'Show details for new' })).toBeInTheDocument();
});

it('keeps visible pins stable during a background refresh and removes only events outside the viewport', async () => {
  vi.useFakeTimers();
  await openMap({ events: [event('stay', 29.88), event('leave', 31)], clusters: [] });
  const pin = screen.getByRole('button', { name: 'Show details for stay' });
  vi.spyOn(map, 'getBounds').mockReturnValue(L.latLngBounds([29, -99], [30, -97]));
  let finish;
  getMapData.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  act(() => { map.fire('movestart'); map.fire('move'); map.fire('moveend'); });
  expect(screen.getByRole('button', { name: 'Show details for stay' })).toBe(pin);
  expect(screen.queryByRole('button', { name: 'Show details for leave' })).not.toBeInTheDocument();
  expect(screen.queryByText('Loading event pins…')).not.toBeInTheDocument();
  expect(screen.getByText('1 event on the map')).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.getByRole('button', { name: 'Show details for stay' })).toBe(pin);
  await act(async () => { finish({ events: [event('stay', 29.88), event('new', 29.9)], clusters: [] }); });
  expect(screen.getByRole('button', { name: 'Show details for stay' })).toBe(pin);
  expect(screen.getByRole('button', { name: 'Show details for new' })).toBeInTheDocument();
});

it('preserves the selected member when zoom splits a cluster and merges it again', async () => {
  vi.useFakeTimers();
  const events = [event('first', 29.5), event('chosen', 29.6)];
  const grouped = { events, clusters: [{ latitude: 29.55, longitude: -97.94, eventCount: 2, eventIds: ['first', 'chosen'] }] };
  await openMap(grouped);
  vi.spyOn(map, 'getBounds').mockReturnValue(L.latLngBounds([29, -99], [30, -97]));
  fireEvent.click(screen.getByRole('button', { name: /Show 2 events/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
  getMapData.mockResolvedValueOnce({ events: events.map((item) => ({ ...item })), clusters: [] });
  await act(async () => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.getByRole('heading', { name: 'chosen' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Show details for chosen' })).toBeInTheDocument();
  getMapData.mockResolvedValueOnce(grouped);
  await act(async () => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(screen.getByRole('heading', { name: 'chosen' })).toBeInTheDocument();
  expect(screen.getByText('2 of 2 events')).toBeInTheDocument();
});

it('shows initial loading, then an empty state when there are no events', async () => {
  let finish;
  getMapData.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  render(<MemoryRouter><MapView geolocation={{ status: 'idle', coordinates: null }} /></MemoryRouter>);
  expect(screen.getByText('Loading event pins…')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'View events' })).toBeDisabled();
  await act(async () => { finish({ events: [], clusters: [] }); });
  expect(screen.getByText(/No events with a map location yet/)).toBeInTheDocument();
  expect(screen.queryByText('Loading event pins…')).not.toBeInTheDocument();
});

it('ignores an aborted request error after newer viewport results arrive', async () => {
  vi.useFakeTimers();
  await openMap({ events: [], clusters: [] });
  let rejectOld;
  getMapData.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectOld = reject; }));
  act(() => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  getMapData.mockResolvedValueOnce({ events: [event('newest', 29.88)], clusters: [] });
  await act(async () => { map.fire('movestart'); map.fire('moveend'); vi.advanceTimersByTime(200); });
  await act(async () => { rejectOld(new Error('old failure')); });
  expect(screen.getByRole('button', { name: 'Show details for newest' })).toBeInTheDocument();
  expect(screen.queryByText(/Could not.*event pins/)).not.toBeInTheDocument();
});

it('falls back to individual pins when server clusters have unknown or missing member IDs', async () => {
  await openMap({ events: [event('available', 29.88)], clusters: [
    { latitude: 30, longitude: -97.94, eventCount: 2, eventIds: ['unknown'] },
    { latitude: 31, longitude: -97.94, eventCount: 3 },
  ] });
  expect(screen.getByRole('button', { name: 'Show details for available' })).toBeInTheDocument();
  expect(positions()).toEqual([29.88]);
  expect(screen.queryByRole('button', { name: /Show [23] events/ })).not.toBeInTheDocument();
});

it.each([
  [170, 190, 170, -170],
  [-200, 200, -180, 180],
])('normalizes viewport longitudes from %s to %s for requests', async (west, east, expectedWest, expectedEast) => {
  vi.useFakeTimers();
  await openMap({ events: [], clusters: [] });
  vi.spyOn(map, 'getBounds').mockReturnValue(L.latLngBounds([-89, west], [89, east]));
  getMapData.mockResolvedValue({ events: [], clusters: [] });
  await act(async () => { map.fire('moveend'); vi.advanceTimersByTime(200); });
  expect(getMapData.mock.calls.at(-1)[0]).toMatchObject({
    minLongitude: expectedWest, maxLongitude: expectedEast,
    minLatitude: -85.0511, maxLatitude: 85.0511,
  });
});
