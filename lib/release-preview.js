import { auth } from '@/lib/auth';
import { getSiteAccess } from '@/lib/site-access';
import { db } from '@/lib/db';
import { validId } from '@/lib/releases';
export async function loadReleasePreview(id, headers) {
  const session = await auth.api.getSession({ headers });
  if (!session?.user)
    throw Object.assign(new Error('Sign in required.'), { status: 401 });
  if (!(await getSiteAccess(session.user.id)))
    throw Object.assign(new Error('Site access required.'), { status: 403 });
  if (!validId(id)) return null;
  return db.release.findUnique({ where: { id } });
}
