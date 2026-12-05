import { db } from '@/lib/db';
import serverAuth from '@/lib/serverAuth';
import { validId } from '@/lib/releases';
import { apiError } from '@/lib/api-security';
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).end();
  if (!validId(req.query.id)) return res.status(404).end();
  try {
    const release = await db.release.findUnique({
      where: { id: req.query.id },
      select: { status: true, artwork: true },
    });
    if (!release) return res.status(404).end();
    if (release.status !== 'published') await serverAuth(req);
    const match =
      /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        release.artwork
      );
    if (!match) return res.status(404).end();
    res.setHeader('Content-Type', match[1]);
    return res.send(Buffer.from(match[2], 'base64'));
  } catch (error) {
    return apiError(res, error);
  }
}
