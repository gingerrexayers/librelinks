import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const url = (code) =>
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const source = async (path) => readFile(new URL(path, import.meta.url), 'utf8');
const showsUrl = url(await source('../lib/shows.js'));
const { getShowLinkTarget, summarizeShowClicks, summarizeShowCities } =
  await import(
    url(
      (await source('../lib/show-analytics.js')).replace(
        "'@/lib/shows'",
        JSON.stringify(showsUrl)
      )
    )
  );
const { trackShowAction } = await import(
  url(await source('../lib/track-show-action.js'))
);
const show = {
  id: '0123456789abcdef01234567',
  date: '2026-12-18',
  city: 'Seattle',
  venue: 'Venue',
  venueUrl: 'https://venue.test/',
  ticketStatus: 'tickets',
  ticketUrl: 'https://tickets.test/',
  bill: [{ name: 'Friends', url: 'https://band.test/' }],
  flyerUrl: 'data:image/jpeg;base64,YWJj',
};
test('show targets use saved destinations and protect private addresses', () => {
  assert.deepEqual(getShowLinkTarget(show, 'ticket'), {
    action: 'ticket',
    label: 'Tickets',
    url: show.ticketUrl,
  });
  assert.equal(
    getShowLinkTarget({ ...show, eventStatus: 'canceled' }, 'ticket'),
    null
  );
  assert.equal(
    getShowLinkTarget({ ...show, ticketStatus: 'dm-for-address' }, 'venue'),
    null
  );
  assert.equal(
    getShowLinkTarget({ ...show, venueUrl: 'javascript:bad()' }, 'venue'),
    null
  );
  assert.equal(getShowLinkTarget(show, 'band', -1), null);
  assert.equal(getShowLinkTarget(show, 'band', 100), null);
  assert.equal(getShowLinkTarget(show, 'band', 0).label, 'Friends');
  assert.equal(
    getShowLinkTarget(show, 'flyer').url,
    `/api/shows/${show.id}/flyer`
  );
  assert.equal(getShowLinkTarget(show, 'unknown'), null);
});
test('show totals exclude details opens and keep shows separate', () => {
  const rows = summarizeShowClicks(
    [show, { ...show, id: 'other' }],
    [
      { showId: show.id, action: 'ticket', _count: { _all: 3 } },
      { showId: show.id, action: 'band', _count: { _all: 2 } },
      { showId: show.id, action: 'details', _count: { _all: 9 } },
      { showId: 'deleted', action: 'ticket', _count: { _all: 20 } },
    ]
  );
  assert.equal(rows[0].totalClicks, 5);
  assert.equal(rows[0].detailsViews, 9);
  assert.equal(rows[1].totalClicks, 0);
});
test('tracking skips previews and uses keepalive fallback when beacon declines', async () => {
  const oldWindow = globalThis.window,
    oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    oldFetch = globalThis.fetch;
  let beacons = 0,
    requests = [];
  globalThis.window = { location: { search: '' } };
  window.self = window;
  window.top = window;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      sendBeacon: () => {
        beacons++;
        return false;
      },
    },
  });
  globalThis.fetch = async (...args) => {
    requests.push(args);
  };
  try {
    trackShowAction(show.id, 'ticket', { isPreview: true });
    window.location.search = '?isIframe=true';
    trackShowAction(show.id, 'ticket');
    window.location.search = '';
    window.top = {};
    trackShowAction(show.id, 'ticket');
    assert.equal(beacons, 0);
    window.top = window;
    trackShowAction(show.id, 'band', { bandIndex: 0 });
    assert.equal(beacons, 1);
    assert.equal(requests.length, 1);
    assert.equal(requests[0][1].keepalive, true);
    assert.deepEqual(JSON.parse(requests[0][1].body), {
      action: 'band',
      bandIndex: 0,
    });
  } finally {
    globalThis.window = oldWindow;
    globalThis.fetch = oldFetch;
    if (oldNavigator)
      Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});

test('show cities combine multiple dates and keep details separate', () => {
  assert.deepEqual(
    summarizeShowCities([
      { city: 'Olympia, WA', totalClicks: 0, detailsViews: 2 },
      { city: 'Seattle, WA', totalClicks: 2, detailsViews: 1 },
      { city: 'seattle, wa ', totalClicks: 3, detailsViews: 2 },
    ]),
    [
      { city: 'Seattle, WA', totalClicks: 5, detailsViews: 3 },
      { city: 'Olympia, WA', totalClicks: 0, detailsViews: 2 },
    ]
  );
});
