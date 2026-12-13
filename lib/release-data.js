import { cache } from 'react';
import { db } from '@/lib/db';
import { findPublicRelease } from '@/lib/public-releases';
export const loadPublishedRelease = cache(async (slug) => {
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    return null;
  const release = await findPublicRelease(db, { slug });
  if (release) return release;
  // Only old URLs need a reservation lookup and redirect.
  const reservation = await db.releaseSlug.findUnique({ where: { slug } });
  if (!reservation) return undefined;
  return findPublicRelease(db, { _id: { $oid: reservation.releaseId } });
});
