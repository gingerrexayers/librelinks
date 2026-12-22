import serverAuth from '@/lib/serverAuth';
import {
  buildVisitSeries,
  analyticsStart,
  listPageVisits,
} from '@/lib/analytics';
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
      return res.status(200).json([]);
    }

    if (user.id !== currentUser.id) return res.status(403).end();

    const now = Date.now();
    const startDate = analyticsStart(filter, now);
    const visits = await listPageVisits(db, {
      userId: user.id,
      startDate,
      select: {
        viewedAt: true,
      },
      orderBy: {
        viewedAt: 'asc',
      },
    });

    return res.status(200).json(buildVisitSeries(visits, filter, now));
  } catch {
    return res.status(500).end();
  }
}
