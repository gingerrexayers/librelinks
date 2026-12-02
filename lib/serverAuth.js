import { auth } from '@/lib/auth';
import { getSiteAccess } from '@/lib/site-access';
import { requireSameOrigin } from '@/lib/api-security';

export const getRequestHeaders = (req) => {
  const headers = new Headers();
  Object.entries(req.headers).forEach(([key, value]) => {
    if (Array.isArray(value)) headers.set(key, value.join(', '));
    else if (typeof value === 'string') headers.set(key, value);
  });
  return headers;
};

const serverAuth = async (req) => {
  requireSameOrigin(req);
  const session = await auth.api.getSession({
    headers: getRequestHeaders(req),
  });
  const access = session?.user?.id
    ? await getSiteAccess(session.user.id)
    : null;
  if (!access) {
    const error = new Error('Site access required.');
    error.status = 403;
    throw error;
  }
  const { profile, actor, role } = access;
  const { siteRole: _siteRole, ...currentUser } = profile;
  return {
    currentUser: { ...currentUser, role, actorEmail: actor.email },
    actor,
    role,
  };
};

export default serverAuth;
