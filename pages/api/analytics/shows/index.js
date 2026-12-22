import serverAuth from '@/lib/serverAuth';
import { db } from '@/lib/db';
import { getAnalyticsRange } from '@/lib/analytics';
import { summarizeShowClicks } from '@/lib/show-analytics';
import { apiError } from '@/lib/api-security';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  try {
    await serverAuth(req);
    const range = getAnalyticsRange(
      typeof req.query.filter === 'string' ? req.query.filter : 'last_30_days'
    );
    const end = new Date();
    const start = new Date(
      end.getTime() - range.bucketSizeMs * range.bucketCount
    );
    const clickedAt = { gte: start, lte: end };
    const showId = req.query.showId;
    if (showId !== undefined) {
      if (typeof showId !== 'string' || !/^[a-f\d]{24}$/i.test(showId))
        return res.status(400).json({ error: 'Invalid show.' });
      if (
        !(await db.show.findUnique({
          where: { id: showId },
          select: { id: true },
        }))
      )
        return res.status(404).end();
      const groups = await db.showClick.groupBy({
        by: ['action', 'label', 'url'],
        where: { showId, clickedAt },
        _count: { _all: true },
      });
      const links = groups
        .filter((group) => group.action !== 'details')
        .map((group) => ({
          action: group.action,
          label: group.label,
          url: group.url,
          clicks: group._count._all,
        }))
        .sort((a, b) => b.clicks - a.clicks || a.label.localeCompare(b.label));
      return res.json({
        links,
        detailsViews: groups
          .filter((group) => group.action === 'details')
          .reduce((sum, group) => sum + group._count._all, 0),
      });
    }
    const [shows, groups] = await Promise.all([
      db.show.findMany({
        select: { id: true, date: true, city: true, venue: true },
        orderBy: { date: 'asc' },
      }),
      db.showClick.groupBy({
        by: ['showId', 'action'],
        where: { clickedAt },
        _count: { _all: true },
      }),
    ]);
    return res.json(summarizeShowClicks(shows, groups));
  } catch (error) {
    return apiError(res, error);
  }
}
