import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
const code = await readFile(
  new URL('../lib/load-shows.js', import.meta.url),
  'utf8'
);
const { loadShows } = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
);
test('shows loader bounds stalled requests and stalled JSON bodies', async () => {
  for (const body of [false, true]) {
    let signal;
    await assert.rejects(
      loadShows(false, {
        timeoutMs: 10,
        fetcher: async (_, options) => {
          signal = options.signal;
          return body
            ? { ok: true, json: () => new Promise(() => {}) }
            : new Promise(() => {});
        },
      }),
      /timed out/
    );
    assert.equal(signal.aborted, true);
  }
});
test('shows loader returns dates and rejects API errors and malformed responses', async () => {
  assert.deepEqual(
    await loadShows(false, {
      fetcher: async () => ({ ok: true, json: async () => [{ id: 'show' }] }),
    }),
    [{ id: 'show' }]
  );
  await assert.rejects(
    loadShows(false, { fetcher: async () => ({ ok: false }) }),
    /Unable/
  );
  await assert.rejects(
    loadShows(false, {
      fetcher: async () => ({ ok: true, json: async () => ({}) }),
    }),
    /Invalid/
  );
});
