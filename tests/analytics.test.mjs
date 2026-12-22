import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(
  new URL('../lib/analytics.js', import.meta.url),
  'utf8'
);
const {
  getTrackedReferrer,
  getTrackedLocation,
  summarizeLocations,
  analyticsStart,
  buildVisitSeries,
} = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
const request = { headers: {} };

test('campaign sources override browser referrals and are normalized', () => {
  assert.equal(
    getTrackedReferrer(request, 'https://instagram.com/', 'band', ' TikTok '),
    'tiktok'
  );
  assert.equal(
    getTrackedReferrer(request, '', 'band', 'show-poster_11.12'),
    'show-poster_11.12'
  );
});

test('invalid campaign sources fall back to the normal referrer', () => {
  for (const value of [
    null,
    '',
    '   ',
    123,
    ['instagram'],
    '<script>',
    'x'.repeat(65),
  ]) {
    assert.equal(getTrackedReferrer(request, '', 'band', value), 'Direct');
  }
  assert.equal(
    getTrackedReferrer(
      request,
      'https://instagram.com/some-page',
      'band',
      '<invalid>'
    ),
    'instagram.com'
  );
});

test('default visit range includes all 30 days and the current instant', () => {
  const now = Date.UTC(2026, 11, 22, 12);
  const first = now - 30 * 86400000;
  assert.equal(analyticsStart(undefined, now).getTime(), first);
  assert.equal(analyticsStart('last_hour', now).getTime(), now - 3600000);
  const series = buildVisitSeries(
    [first - 1, first, first + 1, now, now + 1].map((viewedAt) => ({
      viewedAt,
    })),
    undefined,
    now
  );
  assert.equal(series.length, 30);
  assert.equal(series[0].visits, 2);
  assert.equal(series.at(-1).visits, 1);
  assert.equal(
    series.reduce((total, row) => total + row.visits, 0),
    3
  );
});

test('location totals include unknown visits and separate cities by country', () => {
  const group = (location, city, count) => ({
    location,
    city,
    _count: { _all: count },
  });
  const data = summarizeLocations([
    group('US', 'Portland', 3),
    group('us', 'portland ', 2),
    group('GB', 'Portland', 1),
    group('US', null, 2),
    group(null, null, 1),
  ]);
  assert.equal(data.total, 9);
  assert.deepEqual(
    data.countries.map((row) => row.visits),
    [7, 1, 1]
  );
  assert.deepEqual(
    data.cities.map((row) => row.visits),
    [5, 3, 1]
  );
  assert.equal(data.cities[1].city, null);
  assert.equal(data.cities[2].location, 'GB');
});

test('missing geolocation stays unknown and encoded provider cities are decoded', () => {
  assert.deepEqual(getTrackedLocation(request, { city: 'Los Angeles' }), {
    location: null,
    city: null,
  });
  assert.deepEqual(
    getTrackedLocation({
      headers: {
        'x-vercel-ip-city': 'New%20York',
        'x-vercel-ip-country': 'US',
      },
    }),
    { location: 'US', city: 'New York' }
  );
});
