import { db } from '@/lib/db';
import serverAuth from '@/lib/serverAuth';
import { apiError } from '@/lib/api-security';
import { validateRelease, validId } from '@/lib/releases';
import { validateArtwork } from '@/lib/release-artwork';
export const config = {
  api: { bodyParser: { sizeLimit: '3mb' }, responseLimit: false },
};
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method))
    return res.status(405).end();
  try {
    await serverAuth(req);
    if (req.method === 'GET')
      return res.json(
        await db.release.findMany({
          orderBy: [{ releaseDate: 'desc' }, { createdAt: 'desc' }],
        })
      );
    const id = req.method === 'POST' ? undefined : req.body?.id;
    if (req.method !== 'POST' && !validId(id))
      return res.status(400).json({ error: 'Invalid release ID.' });
    const previous =
      req.method === 'POST'
        ? null
        : await db.release.findUnique({ where: { id } });
    if (req.method !== 'POST' && !previous) return res.status(404).end();
    if (req.method === 'DELETE') {
      await db.$transaction(async (tx) => {
        await tx.releaseEvent.deleteMany({ where: { releaseId: id } });
        await tx.release.delete({ where: { id } });
        // Slugs stay reserved: a deleted release URL must never point to another release.
      });
      return res.status(204).end();
    }
    const data = validateRelease(req.body);
    await validateArtwork(data.artwork);
    if (
      previous?.status === 'published' &&
      previous.slug !== data.slug &&
      req.body.confirmSlugChange !== true
    )
      return res.status(409).json({
        error:
          'Confirm the published slug change. The previous URL will redirect to the new URL.',
      });
    const saved = await db.$transaction(async (tx) => {
      const reserved = await tx.releaseSlug.findUnique({
        where: { slug: data.slug },
      });
      if (reserved && reserved.releaseId !== id)
        throw Object.assign(
          new Error('This slug is already reserved. Choose another.'),
          { status: 409 }
        );
      if (data.featured)
        await tx.release.updateMany({
          where: { featured: true, ...(id ? { id: { not: id } } : {}) },
          data: { featured: false },
        });
      const release = previous
        ? await tx.release.update({ where: { id }, data })
        : await tx.release.create({ data });
      if (!reserved)
        await tx.releaseSlug.create({
          data: { slug: data.slug, releaseId: release.id },
        });
      return release;
    });
    return res.status(previous ? 200 : 201).json(saved);
  } catch (error) {
    if (error.code === 'P2002')
      return res.status(409).json({ error: 'This slug is already in use.' });
    return apiError(res, error);
  }
}
