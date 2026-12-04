// Bound both the request and response body so the form always becomes usable again.
export async function requestAuth(
  path,
  body,
  { timeoutMs = 20000, fetcher = fetch } = {}
) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetcher(`/api/auth/${path}`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        if (!response.ok)
          throw new Error(
            data?.message ||
              (response.status === 429
                ? 'Too many attempts. Please wait a minute and try again.'
                : 'Unable to sign in. Please try again or continue with Google.')
          );
        if (!data || (path === 'sign-in/email' && !data.user))
          throw new Error(
            'Unexpected sign-in response. Please try again or continue with Google.'
          );
        return data;
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              'The request timed out. Please try again or continue with Google.'
            )
          );
          controller.abort();
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
