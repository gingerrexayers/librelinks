import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { auth } from '@/lib/auth';
import serverAuth from '@/lib/serverAuth';
import { apiError } from '@/lib/api-security';
import { emailConfigured } from '@/lib/email';
import { enforceRateLimit } from '@/lib/rate-limit';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'DELETE'].includes(req.method))
    return res.status(405).end();
  try {
    const { currentUser, role, actor } = await serverAuth(req);
    if (role !== 'owner')
      return res.status(403).json({ error: 'Owner access required.' });
    if (req.method === 'GET') {
      const members = await db.user.findMany({
        where: { siteRole: 'editor' },
        select: { id: true, name: true, email: true },
      });
      return res.json({ members, emailConfigured: emailConfigured() });
    }
    if (req.method === 'DELETE') {
      const id = req.body?.id;
      if (
        typeof id !== 'string' ||
        !/^[a-f\d]{24}$/i.test(id) ||
        id === currentUser.id
      )
        return res.status(400).json({ error: 'Invalid member.' });
      await db.user.update({ where: { id }, data: { siteRole: null } });
      await db.session.deleteMany({ where: { userId: id } });
      return res.status(204).end();
    }
    if (!emailConfigured())
      return res
        .status(503)
        .json({
          error:
            'Configure Resend and a sender address before inviting editors.',
        });
    if (
      !enforceRateLimit({
        key: `invite:${actor.id}`,
        limit: 10,
        windowMs: 3600000,
      })
    )
      return res
        .status(429)
        .json({ error: 'Too many invitations. Try again later.' });
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !name ||
      name.length > 120
    )
      return res
        .status(400)
        .json({ error: 'Enter a name and valid email address.' });
    let member = await db.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (member?.id === currentUser.id)
      return res
        .status(400)
        .json({ error: 'Use the password settings for your own account.' });
    if (member)
      member = await db.user.update({
        where: { id: member.id },
        data: { siteRole: 'editor', name },
      });
    else
      member = await db.user.create({
        data: {
          name,
          email,
          handle: `team-${randomUUID()}`,
          siteRole: 'editor',
        },
      });
    try {
      await auth.api.requestPasswordReset({
        body: { email: member.email, redirectTo: '/reset-password' },
      });
    } catch {
      return res
        .status(502)
        .json({
          error:
            'Editor access was saved, but the email could not be sent. Check Resend and resend the invitation.',
        });
    }
    return res.json({ ok: true });
  } catch (error) {
    return apiError(res, error);
  }
}
