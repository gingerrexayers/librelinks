import { db } from '@/lib/db';
import { siteConfig } from '@/config/site';
import { apiError } from '@/lib/api-security';
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const { id } = req.query;
    if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id))
      return res.status(404).end();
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
    const show = await db.show.findUnique({
      where: { id },
      select: { flyerUrl: true },
    });
    const match =
      /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        show?.flyerUrl || ''
      );
    if (!match) return res.status(404).end();
    res.setHeader('Content-Type', match[1]);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(Buffer.from(match[2], 'base64'));
  } catch (error) {
    return apiError(res, error);
  }
}
