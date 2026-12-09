import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const source = await readFile(
  new URL('../lib/profile-image.js', import.meta.url),
  'utf8'
);
const { prepareProfileImage } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

test('large profile photos shrink below the request budget without cropping', async () => {
  const previousBitmap = globalThis.createImageBitmap,
    previousDocument = globalThis.document;
  let closed = false;
  const draws = [];
  const bitmap = {
    width: 4000,
    height: 2000,
    close() {
      closed = true;
    },
  };
  globalThis.createImageBitmap = async () => bitmap;
  const canvas = {
    getContext: () => ({
      fillRect() {},
      drawImage(_bitmap, _x, _y, width, height) {
        draws.push([width, height]);
      },
    }),
    toDataURL: (_type, quality) =>
      `data:image/jpeg;base64,${'A'.repeat(
        Math.round(canvas.width * canvas.height * quality * 2)
      )}`,
  };
  globalThis.document = { createElement: () => canvas };
  try {
    const image = await prepareProfileImage({
      type: 'image/jpeg',
      size: 4 * 1024 * 1024,
    });
    assert.ok(
      Buffer.byteLength(
        JSON.stringify({ image, bio: 'Seattle transgender emo' })
      ) <
        1024 * 1024
    );
    assert.deepEqual(draws[0], [1600, 800]);
    assert.ok(draws.length > 1, 'high-detail images also reduce dimensions');
    assert.ok(draws.every(([width, height]) => width / height === 2));
    assert.equal(closed, true);
  } finally {
    globalThis.createImageBitmap = previousBitmap;
    globalThis.document = previousDocument;
  }
});

test('invalid inputs are rejected before decoding, and failed encodes release the bitmap', async () => {
  await assert.rejects(
    prepareProfileImage({ type: 'image/svg+xml', size: 10 }),
    /JPEG, PNG or WebP/
  );
  await assert.rejects(
    prepareProfileImage({ type: 'image/png', size: 6 * 1024 * 1024 }),
    /under 5 MB/
  );
  const previousBitmap = globalThis.createImageBitmap,
    previousDocument = globalThis.document;
  let closed = false;
  globalThis.createImageBitmap = async () => ({
    width: 100,
    height: 100,
    close() {
      closed = true;
    },
  });
  globalThis.document = { createElement: () => ({ getContext: () => null }) };
  try {
    await assert.rejects(
      prepareProfileImage({ type: 'image/png', size: 100 }),
      /Unable to prepare/
    );
    assert.equal(closed, true);
  } finally {
    globalThis.createImageBitmap = previousBitmap;
    globalThis.document = previousDocument;
  }
});
