'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
export default function ReleaseStats({ release, onClose }) {
  const [range, setRange] = useState('7');
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['release-stats', release.id, range],
    queryFn: async () =>
      (
        await axios.get('/api/analytics/releases', {
          params: { releaseId: release.id, range },
        })
      ).data,
  });
  const table = (caption, headings, rows) => (
    <div className="my-4 max-h-80 overflow-auto">
      <table className="w-full text-left text-xs">
        <caption className="mb-2 text-left text-sm font-semibold">
          {caption}
        </caption>
        <thead>
          <tr>
            {headings.map((heading) => (
              <th key={heading} className="border-b p-2" scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, index) => (
              <tr key={index}>
                {row.map((value, i) => (
                  <td
                    key={i}
                    className="max-w-[160px] break-words border-b p-2"
                  >
                    {value}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={headings.length} className="p-2">
                No events recorded.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
  return (
    <section
      className="mb-6 min-w-0 rounded-xl border bg-white p-4"
      aria-label="Release analytics"
    >
      <div className="flex justify-between gap-3">
        <h2 className="break-words font-bold">{release.title} analytics</h2>
        <button className="min-h-[44px] underline" onClick={onClose}>
          Close
        </button>
      </div>
      <label className="block text-sm">
        Period
        <select
          className="my-2 min-h-[44px] rounded border p-2"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          {['7', '30', '90', 'all'].map((value) => (
            <option key={value} value={value}>
              {value === 'all' ? 'All time' : `${value} days`}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-slate-600">
        Views and outbound clicks are event totals, not unique listeners,
        confirmed streams or purchases. CTR = clicks ÷ views; repeat clicks can
        exceed 100%. Days use UTC. Admin visits are excluded.
      </p>
      {isLoading ? (
        <p className="py-4">Loading analytics…</p>
      ) : isError ? (
        <button className="min-h-[44px] underline" onClick={() => refetch()}>
          Couldn’t load analytics. Retry
        </button>
      ) : (
        data && (
          <>
            <div className="my-4 grid grid-cols-3 gap-3 text-center">
              {[
                ['Views', data.views],
                ['Clicks', data.clicks],
                ['CTR', `${data.ctr.toFixed(1)}%`],
              ].map(([label, value]) => (
                <div key={label} className="rounded border p-2">
                  <p className="text-xs">{label}</p>
                  <p className="text-lg font-bold">{value}</p>
                </div>
              ))}
            </div>
            {table(
              'Platform preference',
              ['Platform', 'Clicks', 'Share'],
              data.platforms.map((row) => [
                row._id,
                row.clicks,
                `${row.percentage.toFixed(1)}%`,
              ])
            )}
            {table(
              'Daily totals (UTC)',
              ['Date', 'Views', 'Clicks'],
              data.daily.map((row) => [row._id, row.views, row.clicks])
            )}
            {table(
              'Referring domains (top 100)',
              ['Domain', 'Views', 'Clicks'],
              data.referrers.map((row) => [
                row._id || 'Direct / unknown',
                row.views,
                row.clicks,
              ])
            )}
            {table(
              'Campaign attribution (top 100)',
              ['Source', 'Medium', 'Campaign', 'Content', 'Views', 'Clicks'],
              data.campaigns.map((row) => [
                row._id.source || '—',
                row._id.medium || '—',
                row._id.campaign || '—',
                row._id.content || '—',
                row.views,
                row.clicks,
              ])
            )}
          </>
        )
      )}
    </section>
  );
}
