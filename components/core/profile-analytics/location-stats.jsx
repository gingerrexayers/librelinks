import COUNTRIES from '@/utils/constants/countries';
import { useState } from 'react';

function LocationList({ title, rows, total }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <div className="min-w-0">
      <h4 className="mb-2 font-semibold">{title}</h4>
      <ul className="divide-y divide-slate-100">
        {(showAll ? rows : rows.slice(0, 5)).map(
          ({ city, location, visits }) => (
            <li
              key={JSON.stringify([location, city])}
              className="flex items-center gap-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1 break-words">
                {city
                  ? [city, location].filter(Boolean).join(', ')
                  : COUNTRIES[location] || location || 'Unknown'}
              </span>
              <span className="font-semibold tabular-nums">
                {visits.toLocaleString()}
              </span>
              <span className="w-16 text-right tabular-nums text-slate-500">
                {(visits / total).toLocaleString(undefined, {
                  style: 'percent',
                  maximumFractionDigits: 1,
                })}
              </span>
            </li>
          )
        )}
      </ul>
      {rows.length > 5 && (
        <button
          type="button"
          className="min-h-[44px] text-sm text-blue-600 underline"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? 'Show fewer' : 'Show all'} {title.toLowerCase()}
        </button>
      )}
    </div>
  );
}

export function LocationStats({ analytics, isError }) {
  return (
    <section className="mt-10 w-full">
      <h3 className="text-xl font-semibold">Visitor locations</h3>
      <p className="mt-1 text-sm text-slate-500">
        Visits and share of all visits. Locations are approximate. Older city
        data may reflect browser time zones.
      </p>
      <div className="mt-4 grid gap-6 rounded-xl border bg-white p-4 sm:grid-cols-2">
        {isError ? (
          <p>Couldn’t load visitor locations.</p>
        ) : !analytics ? (
          <p>Loading locations…</p>
        ) : !analytics.total ? (
          <p>No visits in this period.</p>
        ) : (
          <>
            <LocationList
              title="Countries"
              rows={analytics.countries}
              total={analytics.total}
            />
            <LocationList
              title="Cities"
              rows={analytics.cities}
              total={analytics.total}
            />
          </>
        )}
      </div>
    </section>
  );
}
