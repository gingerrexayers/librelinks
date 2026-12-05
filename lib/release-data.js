import { cache } from 'react';
import { db } from '@/lib/db';
export const loadPublishedRelease = cache(async (slug) => {
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    return null;
  const reservation = await db.releaseSlug.findUnique({ where: { slug } });
  return db.release.findFirst({
    where: {
      ...(reservation ? { id: reservation.releaseId } : { slug }),
      status: 'published',
    },
  });
});
