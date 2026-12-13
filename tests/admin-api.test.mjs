import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const source = await readFile(
  new URL('../lib/shows.js', import.meta.url),
  'utf8'
);
const { validateShow, isPastShow } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
const { apiError } = await import(
  `data:text/javascript;base64,${Buffer.from(
    await readFile(new URL('../lib/api-security.js', import.meta.url), 'utf8')
  ).toString('base64')}`
);

async function handler(path, dependencies) {
  const key = randomUUID();
  globalThis.__adminApiDependencies ??= {};
  globalThis.__adminApiDependencies[key] = dependencies;
  const code = (await readFile(new URL(path, import.meta.url), 'utf8')).replace(
    /import[\s\S]*?from ['"][^'"]+['"];\n/g,
    ''
  );
  const prefix = `const {${Object.keys(dependencies).join(
    ','
  )}} = globalThis.__adminApiDependencies[${JSON.stringify(key)}];\n`;
  return (
    await import(
      `data:text/javascript;base64,${Buffer.from(prefix + code).toString(
        'base64'
      )}`
    )
  ).default;
}
function response() {
  return {
    statusCode: 200,
    body: null,
    setHeader() {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      return this;
    },
  };
}
const editorAuth = async () => ({
  role: 'editor',
  actor: { id: 'editor' },
  currentUser: { id: 'owner' },
});

test('editors cannot invite, list members, revoke access, or delete the owner account', async () => {
  const team = await handler('../pages/api/team/index.js', {
    db: {},
    auth: {},
    serverAuth: editorAuth,
    apiError,
    emailConfigured: () => true,
    enforceRateLimit: () => true,
  });
  for (const method of ['GET', 'POST', 'DELETE']) {
    const res = response();
    await team({ method, body: {}, query: {} }, res);
    assert.equal(res.statusCode, 403);
  }
  const edit = await handler('../pages/api/edit.js', {
    db: {},
    serverAuth: editorAuth,
  });
  const res = response();
  await edit({ method: 'DELETE', body: {} }, res);
  assert.equal(res.statusCode, 403);
});

test('owners cannot issue invitations until email delivery is configured', async () => {
  const team = await handler('../pages/api/team/index.js', {
    db: {},
    auth: {},
    serverAuth: async () => ({
      role: 'owner',
      actor: { id: 'owner' },
      currentUser: { id: 'owner' },
    }),
    apiError,
    emailConfigured: () => false,
    enforceRateLimit: () => true,
  });
  const res = response();
  await team(
    {
      method: 'POST',
      body: { name: 'Editor', email: 'editor@example.com' },
      query: {},
    },
    res
  );
  assert.equal(res.statusCode, 503);
});

test('show creation publishes validated data and preserves private-address protection', async () => {
  let saved;
  const create = await handler('../pages/api/shows.js', {
    db: {
      show: {
        create: async ({ data }) => {
          saved = data;
          return { id: 'show', ...data };
        },
      },
    },
    serverAuth: editorAuth,
    validateShow,
    isPastShow,
    apiError,
    siteConfig: {},
  });
  const res = response();
  await create(
    {
      method: 'POST',
      body: {
        date: '2026-12-18',
        city: 'Seattle, WA',
        venue: 'Ask a Punk',
        ticketStatus: 'dm-for-address',
        ticketUrl: 'mailto:example@example.com',
        venueUrl: 'https://maps.google.com/private',
      },
    },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(saved.venueUrl, '');
  assert.equal(saved.ticketUrl, 'mailto:example@example.com');
});

test('public listings hide a disabled module and do not embed uploaded flyers', async () => {
  const show = {
    id: '0123456789abcdef01234567',
    date: '2099-12-18',
    timezone: 'America/Los_Angeles',
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    flyerUrl: '/api/shows/0123456789abcdef01234567/flyer?v=1',
  };
  let visible = false;
  const publicShows = await handler('../pages/api/shows.js', {
    db: {
      user: { findUnique: async () => ({ id: 'owner' }) },
      link: { findFirst: async () => (visible ? { id: 'module' } : null) },
      show: { findMany: async () => [show] },
    },
    serverAuth: async () => {
      throw new Error('Public GET should not require login');
    },
    validateShow,
    isPastShow,
    apiError,
    siteConfig: { rootHandle: 'band' },
    listPublicShows: async () => [show],
  });
  let res = response();
  await publicShows({ method: 'GET', query: {} }, res);
  assert.deepEqual(res.body, []);
  visible = true;
  res = response();
  await publicShows({ method: 'GET', query: {} }, res);
  assert.equal(res.body.length, 1);
  assert.match(
    res.body[0].flyerUrl,
    /^\/api\/shows\/0123456789abcdef01234567\/flyer\?v=\d+$/
  );
});

test('show click recording rejects cross-origin requests and uses saved destinations', async () => {
  const { requireSameOrigin } = await import(
    `data:text/javascript;base64,${Buffer.from(
      await readFile(new URL('../lib/api-security.js', import.meta.url), 'utf8')
    ).toString('base64')}`
  );
  const showsModule = `data:text/javascript;base64,${Buffer.from(
    source
  ).toString('base64')}`;
  const { getShowLinkTarget } = await import(
    `data:text/javascript;base64,${Buffer.from(
      (
        await readFile(
          new URL('../lib/show-analytics.js', import.meta.url),
          'utf8'
        )
      ).replace("'@/lib/shows'", JSON.stringify(showsModule))
    ).toString('base64')}`
  );
  let saved,
    visible = true;
  const record = await handler('../pages/api/analytics/shows/[id].js', {
    db: {
      user: { findUnique: async () => ({ id: 'owner' }) },
      link: { findFirst: async () => (visible ? { id: 'module' } : null) },
      show: {
        findUnique: async () => ({
          ticketStatus: 'tickets',
          ticketUrl: 'https://saved.test/',
        }),
      },
      showClick: {
        create: async ({ data }) => {
          saved = data;
        },
      },
    },
    siteConfig: { rootHandle: 'band' },
    requireSameOrigin,
    apiError,
    enforceRateLimit: () => true,
    getRequestIp: () => '',
    getShowLinkTarget,
  });
  const req = {
    method: 'POST',
    headers: {
      origin: 'https://band.test',
      host: 'band.test',
      'content-type': 'application/json',
    },
    query: { id: '0123456789abcdef01234567' },
    body: { action: 'ticket', url: 'https://forged.test/' },
  };
  let res = response();
  await record(
    { ...req, headers: { ...req.headers, origin: 'https://evil.test' } },
    res
  );
  assert.equal(res.statusCode, 403);
  assert.equal(saved, undefined);
  res = response();
  await record(req, res);
  assert.equal(res.statusCode, 204);
  assert.equal(saved.url, 'https://saved.test/');
  visible = false;
  res = response();
  await record(req, res);
  assert.equal(res.statusCode, 404);
});

test('show analytics requires authentication and filters drilldown by show and time', async () => {
  let authenticated = false,
    query;
  const stats = await handler('../pages/api/analytics/shows/index.js', {
    serverAuth: async () => {
      if (!authenticated)
        throw Object.assign(new Error('Sign in'), { status: 401 });
    },
    db: {
      show: { findUnique: async () => ({ id: 'show' }) },
      showClick: {
        groupBy: async (args) => {
          query = args;
          return [
            {
              action: 'ticket',
              label: 'Tickets',
              url: 'https://tickets.test/',
              _count: { _all: 4 },
            },
            {
              action: 'details',
              label: 'Show details',
              url: '',
              _count: { _all: 6 },
            },
          ];
        },
      },
    },
    getAnalyticsRange: () => ({ bucketSizeMs: 86400000, bucketCount: 7 }),
    summarizeShowClicks: () => [],
    apiError,
  });
  const req = {
    method: 'GET',
    query: { showId: '0123456789abcdef01234567', filter: 'last_7_days' },
  };
  let res = response();
  await stats(req, res);
  assert.equal(res.statusCode, 401);
  assert.equal(query, undefined);
  authenticated = true;
  res = response();
  await stats(req, res);
  assert.equal(res.body.links[0].clicks, 4);
  assert.equal(res.body.detailsViews, 6);
  assert.equal(query.where.showId, req.query.showId);
  assert.equal(
    query.where.clickedAt.lte - query.where.clickedAt.gte,
    7 * 86400000
  );
});
