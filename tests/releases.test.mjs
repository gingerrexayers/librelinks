import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID, randomBytes, createHmac } from 'node:crypto';
import test from 'node:test';
import sharp from 'sharp';
import React, { useEffect, useRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as faIcons from 'react-icons/fa/index.js';
import * as siIcons from 'react-icons/si/index.js';
import ts from 'typescript';
async function load(path, dependencies = {}) {
  const key = randomUUID();
  globalThis.__releaseTestDependencies ??= {};
  globalThis.__releaseTestDependencies[key] = dependencies;
  let code = (await readFile(new URL(path, import.meta.url), 'utf8')).replace(
    /import[\s\S]*?from ['"][^'"]+['"];\n/g,
    ''
  );
  if (path.endsWith('.jsx'))
    code = ts.transpileModule(code, {
      compilerOptions: {
        jsx: ts.JsxEmit.React,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
  return import(
    `data:text/javascript;base64,${Buffer.from(
      `const {${Object.keys(dependencies).join(
        ','
      )}} = globalThis.__releaseTestDependencies[${JSON.stringify(
        key
      )}];\n${code}`
    ).toString('base64')}`
  );
}
const { validateRelease, validId, publicRelease, releaseMetadata, PLATFORMS } =
  await load('../lib/releases.js');
const { apiError, requireSameOrigin } = await load('../lib/api-security.js');
const {
  releaseAttribution,
  analyticsStart,
  analyticsPipeline,
  analyticsResult,
} = await load('../lib/release-analytics.js');
const { validateArtwork } = await load('../lib/release-artwork.js', { sharp });
const { findPublicRelease } = await load('../lib/public-releases.js');
const releaseId = '0123456789abcdef01234567';
const sample = () => ({
  title: 'Workflow test',
  slug: 'workflow-test',
  type: 'single',
  artwork: 'https://example.com/art.jpg',
  status: 'draft',
  featured: false,
  platformLinks: [
    {
      id: 'spotify-1',
      platform: 'spotify',
      url: 'https://open.spotify.com/album/test-fixture',
      customPlatformName: '',
      ctaLabel: '',
      enabled: true,
    },
  ],
});
const response = () => ({
  statusCode: 200,
  body: null,
  headers: {},
  setHeader(key, value) {
    this.headers[key] = value;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
  send(body) {
    this.body = body;
    return this;
  },
  end() {
    return this;
  },
});
const editorAuth = async () => ({ role: 'editor' });
test('release validation rejects unsafe destinations, invalid slugs/dates, and incomplete publication', () => {
  const base = sample();
  for (const patch of [
    { slug: '../admin' },
    { slug: 'UPPER' },
    { releaseDate: '2026-02-30' },
    { type: 'other' },
    { status: 'public' },
    { featured: 'true' },
    { artwork: 'javascript:alert(1)' },
    { status: 'published', artwork: '' },
    { status: 'published', platformLinks: [] },
  ])
    assert.throws(() => validateRelease({ ...base, ...patch }));
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,x',
    '//evil.com',
    'https://user:pass@example.com',
  ])
    assert.throws(() =>
      validateRelease({
        ...base,
        platformLinks: [{ ...base.platformLinks[0], url }],
      })
    );
  assert.equal(
    validateRelease({
      ...base,
      description: '<script>bad</script>plain',
      releaseDate: '2026-12-05',
    }).description,
    'badplain'
  );
  assert.throws(() =>
    validateRelease({
      ...base,
      platformLinks: [base.platformLinks[0], base.platformLinks[0]],
    })
  );
  assert.throws(() =>
    validateRelease({
      ...base,
      platformLinks: [{ ...base.platformLinks[0], platform: 'custom' }],
    })
  );
});
test('public projections omit internal UPC and disabled links; release metadata uses artwork', () => {
  const release = {
    ...sample(),
    id: releaseId,
    upc: 'internal',
    updatedAt: new Date(),
    artwork: 'data:image/jpeg;base64,AAAA',
    platformLinks: [
      ...sample().platformLinks,
      { ...sample().platformLinks[0], id: 'disabled', enabled: false },
    ],
  };
  const publicData = publicRelease(release);
  assert.equal(publicData.upc, undefined);
  assert.equal(publicData.platformLinks.length, 1);
  assert.match(publicData.artwork, /^\/api\/releases\/.+\/artwork/);
  const metadata = releaseMetadata(release, 'https://band.example');
  assert.equal(
    metadata.title.absolute,
    'Workflow test — Nothing Less Than Angels'
  );
  assert.equal(
    metadata.alternates.canonical,
    'https://band.example/listen/workflow-test'
  );
  assert.match(
    metadata.openGraph.images[0].url,
    /^https:\/\/band.example\/api\/releases\//
  );
  assert.equal(metadata.twitter.card, 'summary_large_image');
});
test('artwork validation decodes images and rejects spoofed and nonsquare uploads', async () => {
  const bytes = await sharp({
    create: { width: 64, height: 64, channels: 3, background: '#000' },
  })
    .png()
    .toBuffer();
  await validateArtwork(`data:image/png;base64,${bytes.toString('base64')}`);
  await assert.rejects(validateArtwork('data:image/png;base64,YWJj'));
  await assert.rejects(
    validateArtwork(`data:image/jpeg;base64,${bytes.toString('base64')}`)
  );
  const rectangle = await sharp({
    create: { width: 64, height: 80, channels: 3, background: '#000' },
  })
    .png()
    .toBuffer();
  await assert.rejects(
    validateArtwork(`data:image/png;base64,${rectangle.toString('base64')}`)
  );
});
test('editor workflow creates, previews, publishes, edits, unpublishes, duplicates and deletes; old slugs stay reserved', async () => {
  const records = new Map(),
    slugs = new Map();
  let sequence = 0;
  const db = {
    release: {
      aggregateRaw: async ({ pipeline }) => {
        const where = pipeline[0].$match;
        return [...records.values()].filter(
          (row) =>
            row.status === where.status &&
            (where._id ? row.id === where._id.$oid : row.slug === where.slug)
        );
      },
      findMany: async () => [...records.values()],
      findUnique: async ({ where }) => records.get(where.id),
      findFirst: async ({ where }) =>
        [...records.values()].find(
          (row) =>
            row.status === where.status &&
            (where.id ? row.id === where.id : row.slug === where.slug)
        ),
      create: async ({ data }) => {
        const row = {
          ...data,
          id: (++sequence).toString(16).padStart(24, '0'),
          updatedAt: new Date(),
        };
        records.set(row.id, row);
        return row;
      },
      update: async ({ where, data }) => {
        const row = { ...records.get(where.id), ...data };
        records.set(row.id, row);
        return row;
      },
      updateMany: async () => {},
      delete: async ({ where }) => records.delete(where.id),
    },
    releaseSlug: {
      findUnique: async ({ where }) => slugs.get(where.slug),
      create: async ({ data }) => {
        slugs.set(data.slug, data);
        return data;
      },
    },
    releaseEvent: { deleteMany: async () => {} },
    $transaction: async (fn) => fn(db),
  };
  const { default: api } = await load('../pages/api/releases/index.js', {
    db,
    serverAuth: editorAuth,
    apiError,
    validateRelease,
    validId,
    validateArtwork,
  });
  const { loadPublishedRelease } = await load('../lib/release-data.js', {
    db,
    cache: (fn) => fn,
    findPublicRelease,
  });
  const call = async (method, body) => {
    const res = response();
    await api({ method, body, query: {} }, res);
    return res;
  };
  let res = await call('POST', sample());
  assert.equal(res.statusCode, 201);
  const id = res.body.id;
  assert.equal(await loadPublishedRelease('workflow-test'), undefined);
  res = await call('GET');
  assert.equal(res.body[0].id, id); // Authenticated preview source.
  res = await call('PUT', { ...res.body[0], status: 'published' });
  assert.equal(res.body.status, 'published');
  assert.equal((await loadPublishedRelease('workflow-test')).id, id);
  res = await call('PUT', { ...res.body, slug: 'new-title' });
  assert.equal(res.statusCode, 409);
  res = await call('PUT', {
    ...records.get(id),
    slug: 'new-title',
    confirmSlugChange: true,
  });
  assert.equal(res.statusCode, 200);
  assert.equal((await loadPublishedRelease('workflow-test')).slug, 'new-title');
  res = await call('POST', {
    ...records.get(id),
    slug: 'duplicate',
    status: 'draft',
    featured: false,
  });
  assert.equal(res.statusCode, 201);
  assert.notEqual(res.body.id, id);
  res = await call('PUT', { ...records.get(id), status: 'draft' });
  assert.equal(res.body.status, 'draft');
  assert.equal(await loadPublishedRelease('new-title'), undefined);
  res = await call('DELETE', { id });
  assert.equal(res.statusCode, 204);
  res = await call('POST', { ...sample(), slug: 'workflow-test' });
  assert.equal(res.statusCode, 409);
});
test('release loading uses one query for current URLs and resolves historical URLs without exposing drafts', async () => {
  const calls = [];
  const published = {
    id: releaseId,
    slug: 'current-title',
    status: 'published',
  };
  const { loadPublishedRelease } = await load('../lib/release-data.js', {
    cache: (fn) => fn,
    findPublicRelease: async (_db, where) => {
      calls.push(where);
      return where.slug === 'current-title' || where._id?.$oid === releaseId
        ? published
        : undefined;
    },
    db: {
      releaseSlug: {
        findUnique: async ({ where }) => {
          calls.push(`reservation:${where.slug}`);
          return where.slug === 'old-title' ? { releaseId } : null;
        },
      },
    },
  });
  assert.equal(await loadPublishedRelease('current-title'), published);
  assert.deepEqual(calls, [{ slug: 'current-title' }]);
  calls.length = 0;
  assert.equal(await loadPublishedRelease('old-title'), published);
  assert.deepEqual(calls, [
    { slug: 'old-title' },
    'reservation:old-title',
    { _id: { $oid: releaseId } },
  ]);
  assert.equal(await loadPublishedRelease('missing'), undefined);
  calls.length = 0;
  assert.equal(await loadPublishedRelease('../invalid'), null);
  assert.deepEqual(calls, []);
});
test('all release admin methods reject unauthorized access before querying or mutating data', async () => {
  const { default: api } = await load('../pages/api/releases/index.js', {
    db: {},
    serverAuth: async () => {
      throw Object.assign(new Error('Denied'), { status: 403 });
    },
    apiError,
    validateRelease,
    validId,
    validateArtwork,
  });
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    const res = response();
    await api({ method, body: sample() }, res);
    assert.equal(res.statusCode, 403);
  }
});
test('campaign data strips referrer paths, limits values, keeps daily totals and computes CTR honestly', () => {
  const result = releaseAttribution({
    referrer: 'https://instagram.com/private/path?token=secret',
    utmSource: 'ig',
    utmContent: 'x'.repeat(200),
  });
  assert.equal(result.referrer, 'instagram.com');
  assert.equal(result.utmSource, 'ig');
  assert.equal(result.utmContent.length, 160);
  assert.equal(
    analyticsStart('7', new Date('2026-12-05T10:00:00Z')).toISOString(),
    '2026-11-29T00:00:00.000Z'
  );
  assert.equal(analyticsStart('all'), null);
  assert.throws(() => analyticsStart('365'));
  const stats = analyticsResult(
    {
      totals: [{ views: 2, clicks: 3 }],
      platforms: [{ _id: 'Spotify', clicks: 3 }],
    },
    new Date('2026-12-04T00:00:00Z'),
    new Date('2026-12-05T10:00:00Z')
  );
  assert.equal(stats.ctr, 150);
  assert.equal(stats.daily.length, 2);
  assert.equal(stats.platforms[0].percentage, 100);
  assert.deepEqual(analyticsPipeline(releaseId, null)[0].$match, {
    releaseId: { $oid: releaseId },
  });
});
test('analytics rejects cross-origin, draft and disabled-link events; excludes admin and snapshots campaign attribution', async () => {
  let saved,
    published = true,
    enabled = true,
    admin = false;
  const { default: api } = await load(
    '../pages/api/analytics/releases/index.js',
    {
      db: {
        release: {
          findFirst: async () =>
            published
              ? { platformLinks: [{ ...sample().platformLinks[0], enabled }] }
              : null,
        },
        releaseEvent: {
          create: async ({ data }) => {
            saved = data;
          },
        },
      },
      serverAuth: async () => {
        if (!admin) throw Object.assign(new Error('Denied'), { status: 403 });
      },
      requireSameOrigin,
      apiError,
      getRequestIp: () => 'test',
      randomBytes,
      createHmac,
      validId,
      PLATFORMS,
      releaseAttribution,
      analyticsStart,
      analyticsPipeline,
      analyticsResult,
    }
  );
  const req = (body, origin = 'https://band.example') => ({
    method: 'POST',
    body,
    headers: {
      origin,
      host: 'band.example',
      'content-type': 'application/json',
    },
  });
  const payload = {
    releaseId,
    kind: 'click',
    linkId: 'spotify-1',
    utmSource: 'instagram',
    utmCampaign: 'launch',
    referrer: 'https://instagram.com/path',
  };
  let res = response();
  await api(req(payload, 'https://evil.example'), res);
  assert.equal(res.statusCode, 403);
  res = response();
  await api(req(payload), res);
  assert.equal(res.statusCode, 204);
  assert.equal(saved.platform, 'Spotify');
  assert.equal(saved.utmCampaign, 'launch');
  assert.equal(saved.referrer, 'instagram.com');
  assert.equal(saved.ipAddress, undefined);
  saved = null;
  enabled = false;
  res = response();
  await api(req(payload), res);
  assert.equal(res.statusCode, 400);
  assert.equal(saved, null);
  published = false;
  res = response();
  await api(req(payload), res);
  assert.equal(res.statusCode, 404);
  admin = true;
  res = response();
  await api(req(payload), res);
  assert.equal(res.statusCode, 204);
  assert.equal(saved, null);
  admin = false;
  for (let i = 0; i < 61; i++) {
    res = response();
    await api(req(payload), res);
  }
  assert.equal(res.statusCode, 429);
});
test('tracking never blocks navigation, skips previews, and falls back when beacon declines', async () => {
  const { trackRelease } = await load('../lib/track-release.js');
  const calls = [];
  const previous = {
    window: globalThis.window,
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    fetch: globalThis.fetch,
  };
  const win = {};
  win.self = win;
  win.top = win;
  globalThis.window = win;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { sendBeacon: () => false },
  });
  globalThis.fetch = (...args) => {
    calls.push(args);
    return Promise.resolve();
  };
  try {
    trackRelease({ kind: 'click' }, true);
    assert.equal(calls.length, 0);
    trackRelease({ kind: 'click' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0][1].keepalive, true);
    globalThis.navigator.sendBeacon = () => true;
    trackRelease({ kind: 'view' });
    assert.equal(calls.length, 1);
    globalThis.navigator.sendBeacon = () => {
      throw new Error('blocked');
    };
    assert.doesNotThrow(() => trackRelease({}));
  } finally {
    globalThis.window = previous.window;
    Object.defineProperty(globalThis, 'navigator', previous.navigator);
    globalThis.fetch = previous.fetch;
  }
});

test('preview loader requires a live authorized session before reading a release', async () => {
  let signedIn = false,
    allowed = false,
    reads = 0;
  const { loadReleasePreview } = await load('../lib/release-preview.js', {
    auth: {
      api: {
        getSession: async () => (signedIn ? { user: { id: 'editor' } } : null),
      },
    },
    getSiteAccess: async () => (allowed ? { role: 'editor' } : null),
    db: {
      release: {
        findUnique: async () => {
          reads++;
          return { id: releaseId, status: 'draft' };
        },
      },
    },
    validId,
  });
  await assert.rejects(loadReleasePreview(releaseId, new Headers()), {
    status: 401,
  });
  assert.equal(reads, 0);
  signedIn = true;
  await assert.rejects(loadReleasePreview(releaseId, new Headers()), {
    status: 403,
  });
  assert.equal(reads, 0);
  allowed = true;
  assert.equal(
    (await loadReleasePreview(releaseId, new Headers())).status,
    'draft'
  );
  assert.equal(reads, 1);
  allowed = false;
  await assert.rejects(loadReleasePreview(releaseId, new Headers()), {
    status: 403,
  });
  assert.equal(reads, 1);
});
test('draft uploaded artwork is private and unpublished artwork is not cached', async () => {
  let status = 'draft',
    authorized = false;
  const { default: api } = await load('../pages/api/releases/[id]/artwork.js', {
    db: {
      release: {
        findUnique: async () => ({
          status,
          artwork: 'data:image/png;base64,YWJj',
        }),
      },
    },
    serverAuth: async () => {
      if (!authorized)
        throw Object.assign(new Error('Denied'), { status: 403 });
    },
    validId,
    apiError,
  });
  const req = { method: 'GET', query: { id: releaseId } };
  let res = response();
  await api(req, res);
  assert.equal(res.statusCode, 403);
  authorized = true;
  res = response();
  await api(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Content-Type'], 'image/png');
  status = 'published';
  authorized = false;
  res = response();
  await api(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Cache-Control'], 'private, no-store');
  status = 'draft';
  res = response();
  await api(req, res);
  assert.equal(res.statusCode, 403);
});
test('creation cannot borrow another release ID to claim its reserved historical slug', async () => {
  let created = false;
  const db = {
    releaseSlug: { findUnique: async () => ({ releaseId }) },
    release: {
      create: async () => {
        created = true;
      },
    },
    $transaction: async (fn) => fn(db),
  };
  const { default: api } = await load('../pages/api/releases/index.js', {
    db,
    serverAuth: editorAuth,
    apiError,
    validateRelease,
    validId,
    validateArtwork,
  });
  const res = response();
  await api(
    { method: 'POST', body: { ...sample(), id: releaseId }, query: {} },
    res
  );
  assert.equal(res.statusCode, 409);
  assert.equal(created, false);
});

test('streaming rows render real anchors, recognizable platform names and custom CTAs without players', async () => {
  const { default: ReleaseLinks } = await load(
    '../components/releases/release-links.jsx',
    {
      React,
      useEffect,
      useRef,
      ...Object.fromEntries(
        [
          'FaSpotify',
          'FaApple',
          'FaBandcamp',
          'FaYoutube',
          'FaAmazon',
          'FaSoundcloud',
          'FaLink',
        ].map((key) => [key, faIcons[key]])
      ),
      SiTidal: siIcons.SiTidal,
      SiDeezer: siIcons.SiDeezer,
      PLATFORMS,
      releaseCampaign: () => ({}),
      trackRelease: () => {
        throw new Error('Rendering must not track');
      },
    }
  );
  const links = Object.keys(PLATFORMS).map((platform, index) => ({
    id: `link-${index}`,
    platform,
    url: `https://platform.example/${platform}`,
    customPlatformName: 'Record shop',
    ctaLabel: platform === 'custom' ? 'Buy vinyl' : '',
    enabled: true,
    sortOrder: index,
  }));
  const html = renderToStaticMarkup(
    React.createElement(ReleaseLinks, { releaseId, links, preview: true })
  );
  assert.equal((html.match(/<a /g) || []).length, 9);
  for (const [key, name] of Object.entries(PLATFORMS))
    if (key !== 'custom') assert.ok(html.includes(name));
  assert.ok(html.includes('Buy / Listen'));
  assert.ok(html.includes('Buy vinyl'));
  assert.ok(html.includes('Record shop'));
  assert.ok(html.includes('href="https://platform.example/spotify"'));
  assert.ok(!html.includes('<iframe'));
  assert.ok(!html.includes('<audio'));
});
