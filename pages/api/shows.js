import { db } from '@/lib/db';
import serverAuth from '@/lib/serverAuth';
import { validateShow, isPastShow } from '@/lib/shows';
import { apiError } from '@/lib/api-security';
import { siteConfig } from '@/config/site';

export const config = {
  api: { bodyParser: { sizeLimit: '3mb' }, responseLimit: false },
};
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method))
    return res.status(405).end();
  try {
    if (req.method === 'GET') {
      if (req.query.admin === 'true') await serverAuth(req);
      else {
        const profile = await db.user.findUnique({
          where: { handle: siteConfig.rootHandle },
          select: { id: true },
        });
        const block =
          profile &&
          (await db.link.findFirst({
            where: { userId: profile.id, blockType: 'shows', archived: false },
          }));
        if (!block) return res.json([]);
      }
      const shows = await db.show.findMany({ orderBy: { date: 'asc' } });
      if (req.query.admin === 'true') return res.json(shows);
      return res.json(
        shows
          .filter((show) => isPastShow(show) === (req.query.past === 'true'))
          .map((show) => ({
            ...show,
            flyerUrl: show.flyerUrl?.startsWith('data:')
              ? `/api/shows/${show.id}/flyer?v=${show.updatedAt.getTime()}`
              : show.flyerUrl,
          }))
      );
    }
    await serverAuth(req);
    if (req.method === 'POST')
      return res
        .status(201)
        .json(await db.show.create({ data: validateShow(req.body) }));
    const id = req.body?.id;
    if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id))
      return res.status(400).json({ error: 'Invalid show ID.' });
    if (!(await db.show.findUnique({ where: { id } })))
      return res.status(404).json({ error: 'Show not found.' });
    if (req.method === 'DELETE') {
      await db.showClick.deleteMany({ where: { showId: id } });
      await db.show.delete({ where: { id } });
      return res.status(204).end();
    }
    return res.json(
      await db.show.update({ where: { id }, data: validateShow(req.body) })
    );
  } catch (error) {
    return apiError(res, error);
  }
}
