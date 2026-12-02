import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

async function loadFile(path, imports) {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [statement, replacement] of imports)
    source = source.replace(statement, replacement);
  return import(
    `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
  );
}
const users = {
  owner: { id: 'owner', handle: 'band', email: 'owner@example.com' },
  editor: {
    id: 'editor',
    handle: 'team-member',
    email: 'editor@example.com',
    siteRole: 'editor',
  },
  outsider: { id: 'outsider', handle: 'other', siteRole: null },
};
globalThis.__accessTestDb = {
  user: {
    findUnique: async ({ where }) =>
      where.handle === 'band' ? users.owner : users[where.id] || null,
  },
};
const { getSiteAccess } = await loadFile('../lib/site-access.js', [
  ["import { db } from '@/lib/db';", 'const db = globalThis.__accessTestDb;'],
  [
    "import { siteConfig } from '@/config/site';",
    "const siteConfig = { rootHandle: 'band' };",
  ],
]);
globalThis.__getAccessForTest = getSiteAccess;
const { requireSameOrigin } = await loadFile('../lib/api-security.js', []);
globalThis.__originForTest = requireSameOrigin;
const { default: serverAuth } = await loadFile('../lib/serverAuth.js', [
  [
    "import { auth } from '@/lib/auth';",
    'const auth = { api: { getSession: async () => globalThis.__testSession } };',
  ],
  [
    "import { getSiteAccess } from '@/lib/site-access';",
    'const getSiteAccess = globalThis.__getAccessForTest;',
  ],
  [
    "import { requireSameOrigin } from '@/lib/api-security';",
    'const requireSameOrigin = globalThis.__originForTest;',
  ],
]);

test('only the root profile owner and invited editors have site access', async () => {
  assert.equal((await getSiteAccess('owner')).role, 'owner');
  assert.equal((await getSiteAccess('editor')).role, 'editor');
  assert.equal(await getSiteAccess('outsider'), null);
  assert.equal(await getSiteAccess('missing'), null);
});
test('editor content actions target NLTA, while their actor identity remains their own', async () => {
  globalThis.__testSession = { user: { id: 'editor' } };
  const access = await serverAuth({ method: 'GET', headers: {} });
  assert.equal(access.currentUser.id, 'owner');
  assert.equal(access.actor.id, 'editor');
  assert.equal(access.currentUser.role, 'editor');
});
test('revoking membership blocks an existing session immediately', async () => {
  globalThis.__testSession = { user: { id: 'editor' } };
  users.editor.siteRole = null;
  await assert.rejects(
    () => serverAuth({ method: 'GET', headers: {} }),
    (error) => error.status === 403
  );
  users.editor.siteRole = 'editor';
});
test('cookie mutations reject cross-origin or non-JSON browser submissions', () => {
  assert.throws(
    () =>
      requireSameOrigin({
        method: 'POST',
        headers: {
          host: 'band.test',
          origin: 'https://evil.test',
          'content-type': 'application/json',
        },
      }),
    (error) => error.status === 403
  );
  assert.throws(
    () =>
      requireSameOrigin({
        method: 'POST',
        headers: {
          host: 'band.test',
          origin: 'https://band.test',
          'content-type': 'application/x-www-form-urlencoded',
        },
      }),
    (error) => error.status === 415
  );
  assert.doesNotThrow(() =>
    requireSameOrigin({
      method: 'POST',
      headers: {
        host: 'band.test',
        origin: 'https://band.test',
        'content-type': 'application/json',
      },
    })
  );
});

test('auth disables public signup and rejects new OAuth users and outsider sessions', async () => {
  const options = await loadFile('../lib/auth.js', [
    [
      "import { betterAuth } from 'better-auth';",
      'const betterAuth = options => options;',
    ],
    [
      "import { prismaAdapter } from 'better-auth/adapters/prisma';",
      'const prismaAdapter = () => ({});',
    ],
    ["import { db } from '@/lib/db';", 'const db = globalThis.__accessTestDb;'],
    [
      "import { APIError } from 'better-auth/api';",
      'class APIError extends Error {}',
    ],
    [
      "import { getSiteAccess } from '@/lib/site-access';",
      'const getSiteAccess = globalThis.__getAccessForTest;',
    ],
    [
      "import { sendPasswordEmail } from '@/lib/email';",
      'const sendPasswordEmail = async () => {};',
    ],
  ]);
  assert.equal(options.auth.emailAndPassword.enabled, true);
  assert.equal(options.auth.emailAndPassword.disableSignUp, true);
  await assert.rejects(() =>
    options.auth.databaseHooks.user.create.before({
      email: 'stranger@example.com',
    })
  );
  await assert.rejects(() =>
    options.auth.databaseHooks.session.create.before({ userId: 'outsider' })
  );
  await assert.doesNotReject(() =>
    options.auth.databaseHooks.session.create.before({ userId: 'editor' })
  );
});
