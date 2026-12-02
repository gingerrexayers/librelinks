import { db } from '@/lib/db';
import { siteConfig } from '@/config/site';

export async function getSiteAccess(userId) {
  const [actor, profile] = await Promise.all([
    db.user.findUnique({ where: { id: userId } }),
    db.user.findUnique({ where: { handle: siteConfig.rootHandle } }),
  ]);
  if (!actor || !profile) return null;
  const role = actor.id === profile.id ? 'owner' : actor.siteRole;
  return role === 'owner' || role === 'editor'
    ? { actor, profile, role }
    : null;
}
