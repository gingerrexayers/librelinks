import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const code = await readFile(
  new URL('../lib/auth-request.js', import.meta.url),
  'utf8'
);
const { requestAuth } = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
);
test('password requests send same-origin JSON and return successful users', async () => {
  let request;
  const data = await requestAuth(
    'sign-in/email',
    { email: 'test@example.invalid', password: 'test-password' },
    {
      fetcher: async (...args) => {
        request = args;
        return { ok: true, json: async () => ({ user: { id: 'test' } }) };
      },
    }
  );
  assert.equal(request[0], '/api/auth/sign-in/email');
  assert.equal(request[1].credentials, 'same-origin');
  assert.equal(JSON.parse(request[1].body).email, 'test@example.invalid');
  assert.equal(data.user.id, 'test');
});
test('server errors and malformed successes reject clearly', async () => {
  await assert.rejects(
    requestAuth(
      'sign-in/email',
      {},
      {
        fetcher: async () => ({
          ok: false,
          status: 401,
          json: async () => ({ message: 'Invalid email or password' }),
        }),
      }
    ),
    /Invalid email or password/
  );
  await assert.rejects(
    requestAuth(
      'sign-in/email',
      {},
      { fetcher: async () => ({ ok: true, json: async () => null }) }
    ),
    /Unexpected sign-in response/
  );
});
test('stalled request and stalled response body time out and abort', async () => {
  for (const stalledBody of [false, true]) {
    let signal;
    const fetcher = async (_, options) => {
      signal = options.signal;
      return stalledBody
        ? { ok: true, json: () => new Promise(() => {}) }
        : new Promise(() => {});
    };
    await assert.rejects(
      requestAuth('sign-in/email', {}, { fetcher, timeoutMs: 10 }),
      /timed out/
    );
    assert.equal(signal.aborted, true);
  }
});
