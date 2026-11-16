// Shared database-shaped fixtures for tests and the temporary local map preview.
const START = '2099-06-01T18:00:00Z';
const END = '2099-06-01T21:00:00Z';
export const mockEvents = [{
  id: '11111111-1111-1111-1111-111111111111',
  title: 'TXSTHack Kickoff', description: 'Opening night', category: 'Tech', host: 'TXST',
  starts_at: START, ends_at: END, event_date: '2099-06-01',
  venue: 'Innovation Lab', city: 'San Marcos', location: 'Innovation Lab · San Marcos',
  latitude: 29.88, longitude: -97.94,
  image_url: 'https://example.com/kickoff.jpg', source_link: 'https://example.com/events/kickoff',
  attendee_count: 2, attendees: [{ name: 'Sam' }], tags: ['Tech', 'Campus'],
  external_source_id: 'src-kickoff', created_at: '2099-01-01T00:00:00Z', updated_at: '2099-01-02T00:00:00Z',
}];

const previewTemplates = [
  ...mockEvents,
  { ...mockEvents[0], id: '22222222-2222-2222-2222-222222222222', title: 'TXSTHack Workshop', description: 'Build and learn together.', starts_at: '2099-06-02T18:00:00Z', ends_at: '2099-06-02T20:00:00Z', event_date: '2099-06-02', external_source_id: 'src-workshop' },
  { ...mockEvents[0], id: '33333333-3333-3333-3333-333333333333', title: 'Riverside Meetup', description: 'Meet friends by the river.', category: 'Community', venue: 'Sewell Park', location: 'Sewell Park · San Marcos', latitude: 29.8891, longitude: -97.9344, external_source_id: 'src-riverside' },
  {
    ...mockEvents[0], id: '44444444-4444-4444-4444-444444444444',
    title: 'Build Your First App', description: 'A beginner-friendly coding session. Bring a laptop and an idea.',
    starts_at: '2099-06-03T17:00:00Z', ends_at: '2099-06-03T19:00:00Z', event_date: '2099-06-03',
    external_source_id: 'src-first-app',
  },
  {
    ...mockEvents[0], id: '55555555-5555-5555-5555-555555555555',
    title: 'Sunset Acoustic Session', description: 'Bring a blanket for a relaxed evening of acoustic music by the river.',
    category: 'Music', host: 'Campus Music Club', tags: ['Music', 'Outdoors'],
    venue: 'Sewell Park', location: 'Sewell Park · San Marcos', latitude: 29.8891, longitude: -97.9344,
    starts_at: '2099-06-02T23:00:00Z', ends_at: '2099-06-03T01:00:00Z', event_date: '2099-06-02',
    external_source_id: 'src-acoustic',
  },
  {
    ...mockEvents[0], id: '66666666-6666-6666-6666-666666666666',
    title: 'Downtown Makers Market', description: 'Explore handmade art, local crafts, and student-run stalls.',
    category: 'Arts', host: 'Local Makers', tags: ['Arts', 'Community'],
    venue: 'Downtown Square', location: 'Downtown Square · San Marcos', latitude: 29.8824, longitude: -97.9404,
    starts_at: '2099-06-04T15:00:00Z', ends_at: '2099-06-04T19:00:00Z', event_date: '2099-06-04',
    external_source_id: 'src-makers',
  },
  {
    ...mockEvents[0], id: '77777777-7777-7777-7777-777777777777',
    title: 'Creative Sketch Meetup', description: 'Bring your sketchbook and meet other campus creatives. All skill levels welcome.',
    category: 'Arts', host: 'Student Art Club', tags: ['Arts', 'Campus'],
    venue: 'LBJ Student Center', location: 'LBJ Student Center · San Marcos', latitude: 29.8885, longitude: -97.9439,
    starts_at: '2099-06-05T19:00:00Z', ends_at: '2099-06-05T21:00:00Z', event_date: '2099-06-05',
    external_source_id: 'src-sketch',
  },
  {
    ...mockEvents[0], id: '88888888-8888-8888-8888-888888888888',
    title: 'Board Game Break', description: 'Drop in for board games, friendly competition, and new connections.',
    category: null, host: 'Student Activities', tags: [],
    venue: 'LBJ Student Center', location: 'LBJ Student Center · San Marcos', latitude: 29.8885, longitude: -97.9439,
    starts_at: '2099-06-06T20:00:00Z', ends_at: '2099-06-06T22:00:00Z', event_date: '2099-06-06',
    external_source_id: 'src-board-games',
  },
];

// Relative local dates keep the development preview useful on any day.
function previewSchedule(offset, startHour = 10, endHour = 12) {
  const start = new Date();
  start.setDate(start.getDate() + offset);
  start.setHours(startHour, 0, 0, 0);
  const end = new Date(start);
  end.setHours(endHour, 59, 59, 999);
  const event_date = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return { starts_at: start.toISOString(), ends_at: end.toISOString(), event_date };
}

const offsets = [0, 1, 0, 2, 1, 3, 5, 7];
export const mapPreviewEvents = [
  ...previewTemplates.map((event, index) => ({
    ...event, ...previewSchedule(offsets[index], offsets[index] === 0 ? 0 : 10, offsets[index] === 0 ? 23 : 12),
  })),
  { ...mockEvents[0], id: '99999999-9999-9999-9999-999999999999', title: 'Yesterday’s Meetup (hidden)', external_source_id: 'src-past-preview', ...previewSchedule(-1) },
];
