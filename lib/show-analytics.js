import { safeUrl } from '@/lib/shows';

export const SHOW_ACTION_LABELS = {
  ticket: 'Tickets / DM',
  band: 'Lineup links',
  venue: 'Venue / directions',
  flyer: 'Full flyer',
  details: 'Show details',
};

// Resolve labels and destinations from stored show data, never from the client.
export function getShowLinkTarget(show, action, bandIndex) {
  if (!show) return null;
  if (action === 'details') return { action, label: 'Show details', url: '' };
  if (action === 'ticket') {
    if (
      (show.eventStatus || 'scheduled') !== 'scheduled' ||
      !['tickets', 'dm-for-address'].includes(show.ticketStatus)
    )
      return null;
    const url = safeUrl(show.ticketUrl, {
      contact: show.ticketStatus === 'dm-for-address',
    });
    return url
      ? {
          action,
          label:
            show.ticketStatus === 'dm-for-address'
              ? 'DM for address'
              : 'Tickets',
          url,
        }
      : null;
  }
  if (action === 'band') {
    if (!Number.isInteger(bandIndex) || bandIndex < 0) return null;
    const act = show.bill?.[bandIndex];
    const url = safeUrl(act?.url);
    return url ? { action, label: act.name, url } : null;
  }
  if (action === 'venue') {
    if (show.ticketStatus === 'dm-for-address') return null;
    const url = safeUrl(show.venueUrl);
    return url ? { action, label: show.venue, url } : null;
  }
  if (action === 'flyer') {
    if (!safeUrl(show.flyerUrl, { image: true })) return null;
    return {
      action,
      label: 'Full flyer',
      url: show.flyerUrl.startsWith('data:')
        ? `/api/shows/${show.id}/flyer`
        : show.flyerUrl,
    };
  }
  return null;
}

export function summarizeShowClicks(shows, groups) {
  const rows = new Map(
    shows.map((show) => [
      show.id,
      {
        ...show,
        totalClicks: 0,
        detailsViews: 0,
        byAction: { ticket: 0, band: 0, venue: 0, flyer: 0 },
      },
    ])
  );
  for (const group of groups) {
    const row = rows.get(group.showId);
    if (!row) continue;
    const count = group._count._all;
    if (group.action === 'details') row.detailsViews += count;
    else if (Object.hasOwn(row.byAction, group.action)) {
      row.byAction[group.action] += count;
      row.totalClicks += count;
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.totalClicks - a.totalClicks || a.date.localeCompare(b.date)
  );
}

export function summarizeShowCities(shows) {
  const cities = new Map();
  for (const show of shows) {
    const city = show.city.trim();
    const key = city.toLowerCase();
    if (!cities.has(key))
      cities.set(key, { city, totalClicks: 0, detailsViews: 0 });
    const row = cities.get(key);
    row.totalClicks += show.totalClicks;
    row.detailsViews += show.detailsViews;
  }
  return [...cities.values()].sort(
    (a, b) => b.totalClicks - a.totalClicks || b.detailsViews - a.detailsViews
  );
}
