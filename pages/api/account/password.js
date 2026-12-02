import { auth } from '@/lib/auth';
import serverAuth, { getRequestHeaders } from '@/lib/serverAuth';
import { db } from '@/lib/db';
import { apiError } from '@/lib/api-security';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();
  try {
    const { actor } = await serverAuth(req);
    if (req.method === 'GET') {
      const account = await db.account.findFirst({
        where: { userId: actor.id, providerId: 'credential' },
        select: { id: true },
      });
      return res.json({ hasPassword: Boolean(account), email: actor.email });
    }
    await auth.api.setPassword({
      headers: getRequestHeaders(req),
      body: { newPassword: req.body?.password },
    });
    return res.json({ ok: true });
  } catch (error) {
    if (error.statusCode === 400 || error.statusCode === 401)
      return res
        .status(error.statusCode)
        .json({
          error:
            error.body?.message ||
            'Sign in again and try setting your password.',
        });
    return apiError(res, error);
  }
}
