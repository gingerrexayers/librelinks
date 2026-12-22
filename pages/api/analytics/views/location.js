import serverAuth from '@/lib/serverAuth';
import { analyticsStart, summarizeLocations } from '@/lib/analytics';
import { db } from '@/lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).end();
  }

  try {
    const { currentUser } = await serverAuth(req);
    const { handle, filter } = req.query;

    if (!handle || typeof handle !== 'string') {
      return res.status(404).end();
    }

    const user = await db.user.findUnique({
      where: { handle },
      select: { id: true },
    });

    if (!user) {
      return res.status(200).json(summarizeLocations([]));
    }

    if (user.id !== currentUser.id) return res.status(403).end();

    const startDate = analyticsStart(filter);
    const groups = await db.pageVisit.groupBy({
      by: ['location', 'city'],
      where: { userId: user.id, viewedAt: { gte: startDate } },
      _count: { _all: true },
    });
    return res.status(200).json(summarizeLocations(groups));
  } catch {
    return res.status(500).end();
  }
}
