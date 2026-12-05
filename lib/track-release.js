export function releaseCampaign() {
  const params = new URLSearchParams(window.location.search);
  return {
    referrer: document.referrer,
    ...Object.fromEntries(
      ['Source', 'Medium', 'Campaign', 'Content'].map((key) => [
        `utm${key}`,
        params.get(`utm_${key.toLowerCase()}`) || '',
      ])
    ),
  };
}
export function trackRelease(payload, preview = false) {
  if (typeof window === 'undefined' || preview || window.self !== window.top)
    return;
  try {
    const body = JSON.stringify(payload);
    if (
      navigator.sendBeacon?.(
        '/api/analytics/releases',
        new Blob([body], { type: 'application/json' })
      )
    )
      return;
    fetch('/api/analytics/releases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* Analytics must never prevent listening. */
  }
}
