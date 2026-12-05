export function releaseAttribution(input = {}) {
  const clean = (key) =>
    typeof input[key] === 'string'
      ? input[key].replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 160)
      : '';
  let referrer = '';
  try {
    const url = new URL(input.referrer);
    if (['https:', 'http:'].includes(url.protocol))
      referrer = url.hostname.slice(0, 253);
  } catch {
    /* Direct visit. */
  }
  return {
    referrer,
    utmSource: clean('utmSource'),
    utmMedium: clean('utmMedium'),
    utmCampaign: clean('utmCampaign'),
    utmContent: clean('utmContent'),
  };
}
export function analyticsStart(range, now = new Date()) {
  if (!['7', '30', '90', 'all'].includes(range))
    throw Object.assign(new Error('Invalid analytics range.'), { status: 400 });
  if (range === 'all') return null;
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - Number(range) + 1);
  return start;
}
export function analyticsPipeline(releaseId, start) {
  const count = { $sum: 1 },
    views = { $sum: { $cond: [{ $eq: ['$kind', 'view'] }, 1, 0] } },
    clicks = { $sum: { $cond: [{ $eq: ['$kind', 'click'] }, 1, 0] } };
  return [
    {
      $match: {
        releaseId: { $oid: releaseId },
        ...(start
          ? { createdAt: { $gte: { $date: start.toISOString() } } }
          : {}),
      },
    },
    {
      $facet: {
        totals: [{ $group: { _id: null, views, clicks } }],
        daily: [
          {
            $group: {
              _id: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$createdAt',
                  timezone: 'UTC',
                },
              },
              views,
              clicks,
            },
          },
          { $sort: { _id: 1 } },
        ],
        platforms: [
          { $match: { kind: 'click' } },
          { $group: { _id: '$platform', clicks: count } },
          { $sort: { clicks: -1 } },
        ],
        referrers: [
          { $group: { _id: '$referrer', views, clicks } },
          { $sort: { views: -1 } },
          { $limit: 100 },
        ],
        campaigns: [
          {
            $group: {
              _id: {
                source: '$utmSource',
                medium: '$utmMedium',
                campaign: '$utmCampaign',
                content: '$utmContent',
              },
              views,
              clicks,
            },
          },
          { $sort: { views: -1 } },
          { $limit: 100 },
        ],
      },
    },
  ];
}
export function analyticsResult(data = {}, start, now = new Date()) {
  const { views = 0, clicks = 0 } = data.totals?.[0] || {};
  const daily = data.daily || [];
  const first =
    start || (daily[0] ? new Date(`${daily[0]._id}T00:00:00Z`) : now);
  const days = new Map(daily.map((row) => [row._id, row]));
  const filled = [];
  for (
    let day = new Date(first);
    day <= now;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const key = day.toISOString().slice(0, 10);
    filled.push(days.get(key) || { _id: key, views: 0, clicks: 0 });
  }
  return {
    views,
    clicks,
    ctr: views ? (clicks / views) * 100 : 0,
    daily: filled,
    platforms: (data.platforms || []).map((row) => ({
      ...row,
      percentage: clicks ? (row.clicks / clicks) * 100 : 0,
    })),
    referrers: data.referrers || [],
    campaigns: data.campaigns || [],
  };
}
