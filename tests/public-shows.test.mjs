import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
const source = await readFile(
  new URL('../lib/public-shows.js', import.meta.url),
  'utf8'
);
const { listPublicShows } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
test('public shows use one database call with profile and visible-block gates before loading shows', async () => {
  let calls = 0,
    pipeline;
  const result = await listPublicShows(
    {
      user: {
        aggregateRaw: async (args) => {
          calls++;
          pipeline = args.pipeline;
          return [];
        },
      },
    },
    'band'
  );
  assert.equal(calls, 1);
  assert.deepEqual(result, []);
  assert.deepEqual(pipeline[0], { $match: { handle: 'band' } });
  const gate = pipeline.findIndex((step) => step.$match?.['visibleBlocks.0']);
  const lookup = pipeline.findIndex((step) => step.$lookup?.from === 'Show');
  assert.ok(gate > 0 && gate < lookup);
  const block = pipeline.find((step) => step.$lookup?.from === 'Link').$lookup;
  assert.equal(block.pipeline[0].$match.archived, false);
  assert.equal(block.pipeline[0].$match.blockType, 'shows');
  assert.deepEqual(block.pipeline[0].$match.$expr, {
    $eq: ['$userId', '$$ownerId'],
  });
  assert.equal(
    pipeline[lookup].$lookup.pipeline[1].$project.flyerUrl.$cond[1].$concat[0],
    '/api/shows/'
  );
});
