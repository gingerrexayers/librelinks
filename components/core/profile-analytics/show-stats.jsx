import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SHOW_ACTION_LABELS, summarizeShowCities } from '@/lib/show-analytics';

async function loadStats(filter, showId) {
  const query = new URLSearchParams({ filter });
  if (showId) query.set('showId', showId);
  const response = await fetch(`/api/analytics/shows?${query}`);
  if (!response.ok) throw new Error('Unable to load show analytics');
  return response.json();
}

function ShowBreakdown({ show, filter }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['show-analytics', filter, show.id],
    queryFn: () => loadStats(filter, show.id),
  });
  if (isLoading)
    return (
      <p className="py-3 text-sm text-slate-500">Loading link breakdown…</p>
    );
  if (isError)
    return (
      <button
        className="min-h-[44px] text-sm text-blue-600 underline"
        onClick={() => refetch()}
      >
        Couldn’t load links. Try again.
      </button>
    );
  return (
    <div id={`analytics-${show.id}`} className="border-t border-slate-200 pt-3">
      {data.links.length ? (
        <ul className="divide-y divide-slate-100">
          {data.links.map((link, index) => (
            <li
              key={index}
              className="flex min-w-0 items-start justify-between gap-3 py-3 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {link.label}{' '}
                  <span className="font-normal text-slate-500">
                    · {SHOW_ACTION_LABELS[link.action]}
                  </span>
                </p>
                <p className="mt-1 break-all text-xs text-slate-500">
                  {link.url}
                </p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">
                {link.clicks} clicks
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-sm text-slate-500">
          No show link clicks in this period.
        </p>
      )}
    </div>
  );
}

export default function ShowStats({ filter, periodLabel }) {
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['show-analytics', filter],
    queryFn: () => loadStats(filter),
  });
  const active = data.filter((show) => show.totalClicks || show.detailsViews);
  const inactiveCount = data.length - active.length;
  const visible = showAll ? data : active;
  return (
    <section className="mt-10 w-full min-w-0" aria-label="Show analytics">
      <h3 className="text-xl font-semibold">Show activity · {periodLabel}</h3>
      <p className="mt-1 text-sm text-slate-500">
        The time range applies to visitor activity, regardless of the show date.
        Opening “Flyer / info” counts as a details view. Previews are excluded.
      </p>
      {active.length > 0 && (
        <table className="mt-4 w-full text-right text-sm tabular-nums">
          <thead className="text-slate-500">
            <tr>
              <th className="text-left">Show city</th>
              <th>Clicks</th>
              <th>Details views</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {summarizeShowCities(active).map(
              ({ city, totalClicks, detailsViews }) => (
                <tr key={city}>
                  <th scope="row" className="py-2 text-left font-medium">
                    {city}
                  </th>
                  <td>{totalClicks}</td>
                  <td>{detailsViews}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      )}
      <div className="mt-4 divide-y divide-slate-200 rounded-xl border bg-white px-4">
        {isLoading ? (
          <p className="py-6 text-sm text-slate-500">Loading show analytics…</p>
        ) : isError ? (
          <button
            onClick={() => refetch()}
            className="min-h-[44px] py-4 text-sm text-blue-600 underline"
          >
            Couldn’t load shows. Try again.
          </button>
        ) : data.length ? (
          <>
            {!visible.length && (
              <p className="py-6 text-sm text-slate-500">
                No recorded clicks or details views in this period.
                {filter !== 'last_30_days' &&
                  ' Try a longer range at the top of the dashboard.'}
              </p>
            )}
            {visible.map((show) => (
              <div key={show.id}>
                <button
                  type="button"
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 py-4 text-left"
                  aria-expanded={expanded === show.id}
                  aria-controls={
                    expanded === show.id ? `analytics-${show.id}` : undefined
                  }
                  onClick={() =>
                    setExpanded(expanded === show.id ? null : show.id)
                  }
                >
                  <span className="min-w-0">
                    <span className="block break-words font-semibold">
                      {show.city} · {show.date}
                    </span>
                    <span className="mt-1 block break-words text-sm text-slate-500">
                      {show.venue}
                    </span>
                    <span className="mt-2 block text-xs leading-relaxed text-slate-500">
                      {show.detailsViews} details{' '}
                      {show.detailsViews === 1 ? 'view' : 'views'}
                      {Object.entries(show.byAction)
                        .filter(([, count]) => count > 0)
                        .map(
                          ([action, count]) =>
                            ` · ${SHOW_ACTION_LABELS[action]}: ${count}`
                        )
                        .join('')}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold tabular-nums">
                    {show.totalClicks}{' '}
                    {show.totalClicks === 1 ? 'click' : 'clicks'}{' '}
                    <span aria-hidden="true">
                      {expanded === show.id ? '−' : '+'}
                    </span>
                  </span>
                </button>
                {expanded === show.id && (
                  <ShowBreakdown show={show} filter={filter} />
                )}
              </div>
            ))}
            {inactiveCount > 0 && (
              <button
                type="button"
                aria-expanded={showAll}
                className="min-h-[44px] text-sm text-blue-600 underline"
                onClick={() => setShowAll(!showAll)}
              >
                {showAll ? 'Hide' : 'Show'} {inactiveCount}{' '}
                {inactiveCount === 1 ? 'show' : 'shows'} with no activity
              </button>
            )}
          </>
        ) : (
          <p className="py-6 text-sm text-slate-500">
            Add a show to see its link analytics here.
          </p>
        )}
      </div>
    </section>
  );
}
