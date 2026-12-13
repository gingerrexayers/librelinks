'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { trackShowAction } from '@/lib/track-show-action';
import { loadShows } from '@/lib/load-shows';
import { isPastShow, safeUrl, TOUR_ACCENT } from '@/lib/shows';

function External({ href, children, contact = false, ...props }) {
  return (
    <a
      href={safeUrl(href, { contact })}
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    >
      {children}
    </a>
  );
}

export function ShowRow({ show, past = false, isPreview = false }) {
  const track = (action, options = {}) =>
    trackShowAction(show.id, action, { ...options, isPreview });
  const [open, setOpen] = useState(false);
  const date = new Date(`${show.date}T12:00:00Z`);
  const label = date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(past ? { year: 'numeric' } : {}),
  });
  const status = show.eventStatus || 'scheduled';
  const cta =
    status !== 'scheduled'
      ? status === 'canceled'
        ? 'Canceled'
        : 'Postponed'
      : {
          tickets: 'Tickets ↗︎',
          'door-only': 'Door only',
          'dm-for-address': 'DM for address ↗︎',
          'sold-out': 'Sold out',
          free: 'Free',
        }[show.ticketStatus];
  const clickable =
    !past &&
    status === 'scheduled' &&
    ['tickets', 'dm-for-address'].includes(show.ticketStatus) &&
    safeUrl(show.ticketUrl, {
      contact: show.ticketStatus === 'dm-for-address',
    });
  const panelId = `show-${show.id}`;
  return (
    <article
      className={`border-t border-white/25 py-5 ${past ? 'opacity-80' : ''}`}
    >
      <div className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-2 sm:grid-cols-[100px_1fr_auto]">
        <time
          dateTime={show.date}
          className="col-span-2 font-mono text-xs uppercase tracking-wide sm:col-span-1 sm:pt-1"
          style={{ color: TOUR_ACCENT }}
        >
          {label}
        </time>
        <div className="min-w-0">
          <h3 className="break-words text-lg font-bold uppercase leading-tight sm:text-xl">
            {show.city}
          </h3>
          <p className="mt-1 text-sm text-white/85">{show.venue}</p>
          {show.bill?.length > 0 && (
            <p className="mt-2 text-xs leading-relaxed text-white/65">
              w/{' '}
              {show.bill.map((act, i) => (
                <span key={i}>
                  {i > 0 && ', '}
                  {safeUrl(act.url) ? (
                    <External
                      href={act.url}
                      onClick={() => track('band', { bandIndex: i })}
                      className="underline decoration-white/30 underline-offset-2"
                    >
                      {act.name}
                    </External>
                  ) : (
                    act.name
                  )}
                </span>
              ))}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px] uppercase text-white/75">
            {[
              show.ageRestriction,
              show.doorsTime && `Doors ${show.doorsTime}`,
              ...show.accessNotes.slice(0, 2),
            ]
              .filter(Boolean)
              .map((badge, i) => (
                <span key={i} className="border border-white/25 px-1.5 py-1">
                  {badge}
                </span>
              ))}
          </div>
        </div>
        <div className="flex max-w-[130px] flex-col items-stretch gap-1 text-center">
          {clickable ? (
            <External
              href={show.ticketUrl}
              onClick={() => track('ticket')}
              contact={show.ticketStatus === 'dm-for-address'}
              className="flex min-h-[44px] items-center justify-center px-3 text-xs font-bold uppercase text-black hover:brightness-110"
              style={{ background: TOUR_ACCENT }}
            >
              {cta}
            </External>
          ) : (
            <span
              className="flex min-h-[44px] items-center justify-center border border-white/30 px-3 text-xs font-semibold uppercase"
              style={{ color: TOUR_ACCENT }}
            >
              {cta}
            </span>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              if (!open) track('details');
              setOpen(!open);
            }}
            className="min-h-[44px] text-xs underline underline-offset-4"
          >
            {open ? '− Close' : '+ Flyer / info'}
          </button>
        </div>
      </div>
      <div id={panelId} hidden={!open}>
        {open && (
          <div className="mt-5 grid gap-5 rounded-sm border border-white/15 bg-white/[.04] p-4 sm:grid-cols-2">
            {safeUrl(show.flyerUrl, { image: true }) && (
              <Dialog.Root
                onOpenChange={(expanded) => {
                  if (expanded) track('flyer');
                }}
              >
                <Dialog.Trigger asChild>
                  <button
                    type="button"
                    aria-label={`View full flyer for ${show.city}`}
                  >
                    <img
                      src={show.flyerUrl}
                      alt={`${show.venue}, ${label} show flyer`}
                      className="h-auto w-full"
                      loading="lazy"
                    />
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 z-50 bg-black/90" />
                  <Dialog.Content
                    aria-describedby={undefined}
                    className="fixed inset-3 z-50 overflow-y-auto bg-black p-3 text-white sm:inset-8"
                  >
                    <Dialog.Title className="sr-only">
                      {show.city} show flyer
                    </Dialog.Title>
                    <Dialog.Close className="sticky top-0 ml-auto flex min-h-[44px] items-center bg-black px-4 text-white underline">
                      Close flyer ×
                    </Dialog.Close>
                    <img
                      src={show.flyerUrl}
                      alt={`${show.venue} full show flyer`}
                      className="mx-auto h-auto max-w-full"
                    />
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            )}
            <div className="space-y-3 text-sm leading-relaxed text-white/85">
              {show.price && (
                <p className="font-bold" style={{ color: TOUR_ACCENT }}>
                  {show.price}
                </p>
              )}
              {show.doorsTime && <p>Doors {show.doorsTime}</p>}
              {show.musicTime && <p>Music {show.musicTime}</p>}
              {(show.doorsTime || show.musicTime) && (
                <p className="text-xs text-white/50">
                  Local time · {show.timezone.replaceAll('_', ' ')}
                </p>
              )}
              {show.accessNotes.map((note, i) => (
                <p key={i}>{note}</p>
              ))}
              {show.notes && (
                <p className="whitespace-pre-wrap">{show.notes}</p>
              )}
              {show.ticketStatus !== 'dm-for-address' &&
                safeUrl(show.venueUrl) && (
                  <External
                    href={show.venueUrl}
                    onClick={() => track('venue')}
                    className="inline-flex min-h-[44px] items-center underline"
                  >
                    Venue / directions ↗︎
                  </External>
                )}
              {show.ticketStatus === 'dm-for-address' && (
                <p>Address shared privately. Use the DM link above.</p>
              )}
              {!show.price &&
                !show.doorsTime &&
                !show.musicTime &&
                !show.notes &&
                !show.accessNotes.length && <p>More details soon.</p>}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export default function Shows({ past = false, isPreview = false }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['shows', past],
    queryFn: ({ signal }) => loadShows(past, { signal }),
    retry: false,
    networkMode: 'always',
    refetchInterval: 60000,
  });
  const shows = data
    .filter((show) => isPastShow(show, now) === past)
    .sort((a, b) =>
      past ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
    );
  return (
    <section
      id={past ? 'past-shows' : 'shows'}
      aria-label={past ? 'Past shows' : 'Upcoming shows'}
      className="my-5 w-full min-w-0 bg-black px-4 py-6 text-white sm:px-6"
      style={{ border: `1px solid ${TOUR_ACCENT}55` }}
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          className="text-2xl font-black uppercase tracking-tight"
          style={{ color: TOUR_ACCENT }}
        >
          {past ? 'Past shows' : 'Upcoming shows'}
        </h2>
      </div>
      {isLoading ? (
        <p className="py-4 text-sm text-white/60">Loading dates…</p>
      ) : isError && !data.length ? (
        <button
          className="min-h-[44px] text-sm underline"
          onClick={() => refetch()}
        >
          Couldn’t load dates. Try again.
        </button>
      ) : shows.length ? (
        shows.map((show) => (
          <ShowRow
            key={show.id}
            show={show}
            past={past}
            isPreview={isPreview}
          />
        ))
      ) : (
        <p className="border-t border-white/25 py-6 text-sm text-white/65">
          {past ? 'No past shows yet.' : 'More shows soon. See you out there.'}
        </p>
      )}
      {isError && data.length > 0 && (
        <button
          className="min-h-[44px] text-xs underline"
          onClick={() => refetch()}
        >
          Couldn’t refresh dates. Try again.
        </button>
      )}
      <Link
        href={past ? '/' : '/shows/past'}
        className="mt-3 inline-flex min-h-[44px] items-center font-mono text-xs uppercase underline underline-offset-4"
        style={{ color: TOUR_ACCENT }}
      >
        {past ? '← Back to the band' : 'Past shows →'}
      </Link>
    </section>
  );
}
