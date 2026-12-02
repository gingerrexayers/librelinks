import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const source = await readFile(
  new URL('../lib/shows.js', import.meta.url),
  'utf8'
);
const { isPastShow, validateShow, safeUrl } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
const show = {
  date: '2026-12-18',
  city: 'Tukwila, WA',
  venue: 'TBA',
  timezone: 'America/Los_Angeles',
  ticketStatus: 'door-only',
  bill: [],
  accessNotes: [],
};

test('archives at 4AM in the venue timezone, not visitor timezone', () => {
  assert.equal(isPastShow(show, new Date('2026-12-19T11:59:59Z')), false);
  assert.equal(isPastShow(show, new Date('2026-12-19T12:00:00Z')), true);
  assert.equal(
    isPastShow(
      { ...show, timezone: 'America/New_York' },
      new Date('2026-12-19T09:00:00Z')
    ),
    true
  );
  assert.equal(isPastShow(show, new Date('2026-12-18T00:00:00Z')), false);
});
test('4AM cutoff survives spring and fall DST changes', () => {
  const spring = { ...show, date: '2026-03-07' };
  assert.equal(isPastShow(spring, new Date('2026-03-08T10:59:59Z')), false);
  assert.equal(isPastShow(spring, new Date('2026-03-08T11:00:00Z')), true);
  const fall = { ...show, date: '2026-10-31' };
  assert.equal(isPastShow(fall, new Date('2026-11-01T11:59:59Z')), false);
  assert.equal(isPastShow(fall, new Date('2026-11-01T12:00:00Z')), true);
});
test('cutoff works across month and year boundaries', () => {
  assert.equal(
    isPastShow(
      { ...show, date: '2026-12-31' },
      new Date('2027-01-01T11:59:59Z')
    ),
    false
  );
  assert.equal(
    isPastShow(
      { ...show, date: '2026-12-31' },
      new Date('2027-01-01T12:00:00Z')
    ),
    true
  );
});
test('private-address mode discards public maps URLs', () => {
  const data = validateShow({
    ...show,
    ticketStatus: 'dm-for-address',
    ticketUrl: 'https://instagram.com/band',
    venueUrl: 'https://maps.google.com/private',
  });
  assert.equal(data.venueUrl, '');
});
test('unknown details are optional and flexible pricing survives', () => {
  const data = validateShow({ ...show, price: '$10–15 / NOTAFLOF' });
  assert.equal(data.price, '$10–15 / NOTAFLOF');
  assert.equal(data.ageRestriction, '');
  assert.equal(data.eventStatus, 'scheduled');
});
test('rejects impossible dates, unsafe URLs, malformed bills and missing CTA targets', () => {
  for (const input of [
    { date: '2026-02-30' },
    { timezone: 'Not/AZone' },
    { ticketStatus: 'tickets' },
    { ticketStatus: 'dm-for-address' },
    { ticketUrl: 'javascript:alert(1)' },
    { flyerUrl: 'data:image/svg+xml;base64,foo' },
    { bill: [{ name: 'Act', url: 'javascript:alert(1)' }] },
    { bill: [{ name: '' }] },
    { accessNotes: [42] },
    { eventStatus: 'unknown' },
  ])
    assert.throws(
      () => validateShow({ ...show, ...input }),
      (error) => error.status === 400
    );
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(
    safeUrl('data:image/jpeg;base64,YWJj', { image: true }),
    'data:image/jpeg;base64,YWJj'
  );
});
