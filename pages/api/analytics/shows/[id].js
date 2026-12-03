import { db } from '@/lib/db';
import { siteConfig } from '@/config/site';
import { requireSameOrigin, apiError } from '@/lib/api-security';
import { enforceRateLimit, getRequestIp } from '@/lib/rate-limit';
import { getShowLinkTarget } from '@/lib/show-analytics';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  try {
    requireSameOrigin(req);
    const { id } = req.query;
    if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id))
      return res.status(400).json({ error: 'Invalid show.' });
    if (
      !enforceRateLimit({
        key: `show-click:${id}:${getRequestIp(req)}`,
        limit: 60,
        windowMs: 60000,
      })
    )
      return res.status(429).end();
    const profile = await db.user.findUnique({
      where: { handle: siteConfig.rootHandle },
      select: { id: true },
    });
    if (
      !profile ||
      !(await db.link.findFirst({
        where: { userId: profile.id, blockType: 'shows', archived: false },
      }))
    )
      return res.status(404).end();
    const show = await db.show.findUnique({ where: { id } });
    if (!show) return res.status(404).end();
    const target = getShowLinkTarget(
      show,
      req.body?.action,
      req.body?.bandIndex
    );
    if (!target)
      return res
        .status(400)
        .json({ error: 'This show action is unavailable.' });
    await db.showClick.create({ data: { showId: id, ...target } });
    return res.status(204).end();
  } catch (error) {
    return apiError(res, error);
  }
}
