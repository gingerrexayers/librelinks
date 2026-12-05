import { createHmac, randomBytes } from 'node:crypto';
import { db } from '@/lib/db';
import serverAuth from '@/lib/serverAuth';
import { requireSameOrigin, apiError } from '@/lib/api-security';
import { getRequestIp } from '@/lib/rate-limit';
import { validId, PLATFORMS } from '@/lib/releases';
import {
  releaseAttribution,
  analyticsStart,
  analyticsPipeline,
  analyticsResult,
} from '@/lib/release-analytics';
export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };
// Short-lived, bounded abuse counters; no visitor identifier is written to the database.
const secret = randomBytes(32);
const counters = new Map();
function permitted(req) {
  const minute = Math.floor(Date.now() / 60000);
  const key = createHmac('sha256', secret)
    .update(`${minute}:${getRequestIp(req)}`)
    .digest('hex');
  if (counters.size > 10000) counters.clear();
  for (const [k, v] of counters) if (v.minute !== minute) counters.delete(k);
  const count = (counters.get(key)?.count || 0) + 1;
  counters.set(key, { minute, count });
  return count <= 60;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();
  try {
    if (req.method === 'GET') {
      await serverAuth(req);
      const { releaseId, range = '7' } = req.query;
      if (!validId(releaseId))
        return res.status(400).json({ error: 'Invalid release.' });
      const start = analyticsStart(range);
      const results = await db.releaseEvent.aggregateRaw({
        pipeline: analyticsPipeline(releaseId, start),
      });
      return res.json(analyticsResult(results[0], start));
    }
    requireSameOrigin(req);
    if (!permitted(req)) return res.status(429).end();
    // Authenticated administrators never contribute to public release analytics.
    try {
      await serverAuth(req);
      return res.status(204).end();
    } catch (error) {
      if (error.status !== 403) throw error;
    }
    const { releaseId, kind, linkId } = req.body || {};
    if (!validId(releaseId) || !['view', 'click'].includes(kind))
      return res.status(400).end();
    const release = await db.release.findFirst({
      where: { id: releaseId, status: 'published' },
      select: { platformLinks: true },
    });
    if (!release) return res.status(404).end();
    const link =
      kind === 'click'
        ? release.platformLinks.find(
            (item) => item.id === linkId && item.enabled
          )
        : null;
    if (kind === 'click' && !link) return res.status(400).end();
    await db.releaseEvent.create({
      data: {
        releaseId,
        kind,
        linkId: link?.id || '',
        platform: link
          ? link.platform === 'custom'
            ? link.customPlatformName
            : PLATFORMS[link.platform]
          : '',
        ...releaseAttribution(req.body),
      },
    });
    return res.status(204).end();
  } catch (error) {
    return apiError(res, error);
  }
}
