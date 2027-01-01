const viewport = { minLatitude: 29, maxLatitude: 30, minLongitude: -99, maxLongitude: -97, zoom: 13 };
const event = (id, latitude = 29.5, longitude = -98) => ({ id, latitude, longitude });
let getMapData;
let fetchMock;

beforeEach(async () => {
  vi.resetModules();
  ({ getMapData } = await import('../services/eventService'));
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

function respond(events = [], clusters = []) {
  fetchMock.mockImplementation(async (url) => ({
    ok: true,
    json: async () => url.includes('/clusters?') ? clusters : { content: events, last: true },
  }));
}

it('fetches all event and cluster pages without losing or duplicating members', async () => {
  const events = Array.from({ length: 105 }, (_, i) => event(`event-${i}`));
  const clusters = events.map(({ id }) => ({ latitude: 29.5, longitude: -98, eventCount: 1, eventIds: [id] }));
  fetchMock.mockImplementation(async (url) => {
    const query = new URL(url, 'https://example.test');
    const page = Number(query.searchParams.get('page'));
    expect(query.searchParams.get('size')).toBe('100');
    const isCluster = query.pathname.endsWith('/clusters');
    expect(query.searchParams.has('zoom')).toBe(isCluster);
    const rows = (isCluster ? clusters : events).slice(page * 100, (page + 1) * 100);
    return { ok: true, json: async () => isCluster ? rows : { content: rows, last: page === 1 } };
  });
  const data = await getMapData(viewport);
  expect(data.events.map(({ id }) => id)).toEqual(events.map(({ id }) => id));
  expect(data.clusters).toEqual(clusters);
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

it('reuses a contained area but filters cached events to the new viewport, including boundaries', async () => {
  respond([event('inside'), event('margin', 30.4), event('south', 29), event('north', 30),
    event('west', 29.5, -99), event('east', 29.5, -97)]);
  const data = await getMapData(viewport);
  expect(data.events.map(({ id }) => id)).toEqual(['inside', 'south', 'north', 'west', 'east']);
  const smaller = await getMapData({ ...viewport, minLatitude: 29.4, maxLatitude: 29.6 });
  expect(smaller.events.map(({ id }) => id)).toEqual(['inside', 'west', 'east']);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('fetches again when the zoom changes or the area is outside the cache', async () => {
  respond();
  await getMapData(viewport);
  await getMapData({ ...viewport, zoom: 14 });
  await getMapData({ ...viewport, minLatitude: 40, maxLatitude: 41 });
  expect(fetchMock).toHaveBeenCalledTimes(6);
});

it('expires cached areas after 60 seconds', async () => {
  vi.useFakeTimers();
  respond();
  await getMapData(viewport);
  vi.advanceTimersByTime(59_999);
  await getMapData(viewport);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(1);
  await getMapData(viewport);
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

it('evicts old areas when more than eight areas are cached', async () => {
  respond();
  for (let zoom = 3; zoom <= 11; zoom++) await getMapData({ ...viewport, zoom });
  expect(fetchMock).toHaveBeenCalledTimes(18);
  await getMapData({ ...viewport, zoom: 11 });
  expect(fetchMock).toHaveBeenCalledTimes(18);
  await getMapData({ ...viewport, zoom: 3 });
  expect(fetchMock).toHaveBeenCalledTimes(20);
});

it('surfaces server errors without saving a failed area in the cache', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 503, text: async () => 'Service unavailable' });
  await expect(getMapData(viewport)).rejects.toThrow(/503/);
  respond([event('recovered')]);
  expect((await getMapData(viewport)).events[0].id).toBe('recovered');
});

it('filters antimeridian viewports without including events near longitude zero', async () => {
  respond([event('east', 29.5, 179), event('west', 29.5, -179), event('outside', 29.5, 0)]);
  const data = await getMapData({ ...viewport, minLongitude: 178, maxLongitude: -178 });
  expect(data.events.map(({ id }) => id)).toEqual(['east', 'west']);
});

it('does not fetch when already aborted and does not cache a response aborted in flight', async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(getMapData(viewport, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetchMock).not.toHaveBeenCalled();
  const active = new AbortController();
  respond([event('old')]);
  const pending = getMapData(viewport, { signal: active.signal });
  active.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  respond([event('new')]);
  expect((await getMapData(viewport)).events[0].id).toBe('new');
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

it.each(['events', 'clusters'])('rejects malformed %s responses and allows a fresh retry', async (kind) => {
  fetchMock.mockImplementation(async (url) => ({ ok: true, json: async () =>
    (url.includes('/clusters?') === (kind === 'clusters')) ? {} : url.includes('/clusters?') ? [] : { content: [], last: true },
  }));
  await expect(getMapData(viewport)).rejects.toThrow(/invalid/);
  respond([event('retry')]);
  expect((await getMapData(viewport)).events[0].id).toBe('retry');
});
