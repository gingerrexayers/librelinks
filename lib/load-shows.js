export async function loadShows(
  past,
  { signal, timeoutMs = 12000, fetcher = fetch } = {}
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  let timer;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetcher(`/api/shows?past=${past}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Unable to load shows');
        const shows = await response.json();
        if (!Array.isArray(shows)) throw new Error('Invalid shows response');
        return shows;
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Loading shows timed out'));
          controller.abort();
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
