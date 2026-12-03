// Small, non-blocking events: keep navigation independent of analytics delivery.
export function trackShowAction(
  showId,
  action,
  { bandIndex, isPreview = false } = {}
) {
  if (
    typeof window === 'undefined' ||
    isPreview ||
    window.self !== window.top ||
    new URLSearchParams(window.location.search).has('isIframe')
  )
    return;
  const payload = JSON.stringify({
    action,
    ...(bandIndex === undefined ? {} : { bandIndex }),
  });
  try {
    if (typeof window.fbq === 'function')
      window.fbq(
        'trackCustom',
        action === 'details' ? 'ShowDetailsView' : 'ShowLinkClick',
        {
          show_id: showId,
          action,
          ...(bandIndex === undefined ? {} : { band_index: bandIndex }),
        }
      );
  } catch {
    /* A blocked pixel must not interrupt first-party analytics. */
  }
  const url = `/api/analytics/shows/${encodeURIComponent(showId)}`;
  try {
    if (
      typeof navigator.sendBeacon === 'function' &&
      navigator.sendBeacon(
        url,
        new Blob([payload], { type: 'application/json' })
      )
    )
      return;
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* Analytics must not interrupt a link, dialog, or show details. */
  }
}
