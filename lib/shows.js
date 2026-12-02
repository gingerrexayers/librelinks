export const TICKET_STATES = [
  'tickets',
  'door-only',
  'dm-for-address',
  'sold-out',
  'free',
];
export const EVENT_STATES = ['scheduled', 'canceled', 'postponed'];
export const TOUR_ACCENT = '#FBC18B';

// Compare calendar dates in the venue's timezone. Before 4AM the previous
// calendar day is still the show day. This also handles DST without fixed offsets.
export function isPastShow(show, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: show.timezone || 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value])
  );
  const localDay = new Date(
    `${parts.year}-${parts.month}-${parts.day}T12:00:00Z`
  );
  if (Number(parts.hour) < 4) localDay.setUTCDate(localDay.getUTCDate() - 1);
  return show.date < localDay.toISOString().slice(0, 10);
}

export function safeUrl(value, { image = false, contact = false } = {}) {
  if (!value) return '';
  if (image && /^\/api\/shows\/[a-f\d]{24}\/flyer(?:\?v=\d+)?$/i.test(value))
    return value;
  if (
    image &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  )
    return value;
  try {
    const parsed = new URL(value);
    if (
      contact &&
      parsed.protocol === 'mailto:' &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.pathname)
    )
      return value;
    return ['https:', 'http:'].includes(parsed.protocol) ? value : '';
  } catch {
    return '';
  }
}

export function validateShow(input) {
  const fail = (message) => {
    const error = new Error(message);
    error.status = 400;
    throw error;
  };
  if (!input || typeof input !== 'object') fail('Invalid show.');
  const text = (key, max = 500) => {
    const value = input[key] ?? '';
    if (typeof value !== 'string' || value.length > max)
      fail(`Invalid ${key}.`);
    return value.trim();
  };
  const date = text('date', 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(`${date}T12:00:00Z`)) ||
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
  )
    fail('Choose a valid date.');
  const timezone = text('timezone', 100) || 'America/Los_Angeles';
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
  } catch {
    fail('Choose a valid timezone.');
  }
  const city = text('city', 120),
    venue = text('venue', 160);
  if (!city || !venue) fail('City and venue are required (TBA is okay).');
  const ticketStatus = text('ticketStatus', 30),
    eventStatus = text('eventStatus', 30) || 'scheduled';
  if (
    !TICKET_STATES.includes(ticketStatus) ||
    !EVENT_STATES.includes(eventStatus)
  )
    fail('Choose a valid show and ticket status.');
  const url = (key, image = false, contact = false) => {
    const value = text(key, image ? 2500000 : 2000);
    if (value && !safeUrl(value, { image, contact }))
      fail(`Use an http(s) URL for ${key}.`);
    return value;
  };
  const ticketUrl = url('ticketUrl', false, ticketStatus === 'dm-for-address');
  if (['tickets', 'dm-for-address'].includes(ticketStatus) && !ticketUrl)
    fail('Add a ticket or DM link for this ticket status.');
  const venueUrl = ticketStatus === 'dm-for-address' ? '' : url('venueUrl');
  const bill = input.bill ?? [];
  if (!Array.isArray(bill) || bill.length > 30) fail('Add up to 30 acts.');
  const cleanBill = bill.map((act) => {
    if (
      !act ||
      typeof act.name !== 'string' ||
      !act.name.trim() ||
      act.name.length > 160 ||
      (act.url &&
        (typeof act.url !== 'string' ||
          act.url.length > 2000 ||
          !safeUrl(act.url)))
    )
      fail('Each act needs a name and an optional http(s) link.');
    return { name: act.name.trim(), url: act.url || '' };
  });
  const accessNotes = input.accessNotes ?? [];
  if (
    !Array.isArray(accessNotes) ||
    accessNotes.length > 20 ||
    accessNotes.some((n) => typeof n !== 'string' || n.length > 250)
  )
    fail('Invalid access notes.');
  const ageRestriction = text('ageRestriction', 30);
  if (!['', 'All Ages', '18+', '21+'].includes(ageRestriction))
    fail('Invalid age restriction.');
  return {
    date,
    timezone,
    city,
    venue,
    ticketStatus,
    ticketUrl,
    venueUrl,
    eventStatus,
    bill: cleanBill,
    accessNotes: accessNotes.map((n) => n.trim()).filter(Boolean),
    ageRestriction,
    doorsTime: text('doorsTime', 40),
    musicTime: text('musicTime', 40),
    price: text('price', 200),
    notes: text('notes', 4000),
    flyerUrl: url('flyerUrl', true),
  };
}
