import { isMapEventCurrent, matchesMapDateRange } from '../components/map/mapDateFilter.jsx';

describe('ongoing and upcoming map events', () => {
  const now = new Date('2026-11-15T12:00:00').getTime();
  it('excludes ended events, including events that ended earlier today', () => {
    expect(isMapEventCurrent({ ends_at: '2026-11-15T11:00:00' }, now)).toBe(false);
    expect(isMapEventCurrent({ ends_at: '2026-11-15T12:00:00' }, now)).toBe(false);
    expect(isMapEventCurrent({ starts_at: '2026-11-14T10:00:00', ends_at: '2026-11-16T12:00:00' }, now)).toBe(true);
    expect(isMapEventCurrent({ event_date: '2026-11-17' }, now)).toBe(true);
  });
  it('uses the calendar day when no valid end time exists and excludes undated events', () => {
    expect(isMapEventCurrent({ event_date: '2026-11-14' }, now)).toBe(false);
    expect(isMapEventCurrent({ event_date: '2026-11-15' }, now)).toBe(true);
    expect(isMapEventCurrent({ starts_at: '2026-11-14T10:00:00', ends_at: 'invalid' }, now)).toBe(false);
    expect(isMapEventCurrent({}, now)).toBe(false);
  });
});

describe('map calendar filtering', () => {
  it('includes both boundaries and supports open ranges', () => {
    const event = { event_date: '2099-06-02' };
    expect(matchesMapDateRange(event, '2099-06-02', '2099-06-02')).toBe(true);
    expect(matchesMapDateRange(event, '', '2099-06-02')).toBe(true);
    expect(matchesMapDateRange(event, '2099-06-02', '')).toBe(true);
    expect(matchesMapDateRange(event, '2099-06-03', '')).toBe(false);
    expect(matchesMapDateRange(event, '', '2099-06-01')).toBe(false);
  });

  it('includes multi-day events that overlap the selected range', () => {
    const event = { event_date: '2099-06-01', ends_at: '2099-06-04T12:00:00' };
    expect(matchesMapDateRange(event, '2099-06-03', '2099-06-03')).toBe(true);
    expect(matchesMapDateRange(event, '2099-06-05', '')).toBe(false);
  });

  it('uses a local start day if event_date is missing and handles undated events', () => {
    expect(matchesMapDateRange({ starts_at: '2099-06-02T23:30:00' }, '2099-06-02', '2099-06-02')).toBe(true);
    expect(matchesMapDateRange({ starts_at: 'invalid' }, '2099-06-02', '')).toBe(false);
    expect(matchesMapDateRange({}, '', '')).toBe(true);
  });
});
