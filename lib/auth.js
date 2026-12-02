import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { db } from '@/lib/db';
import { APIError } from 'better-auth/api';
import { getSiteAccess } from '@/lib/site-access';
import { sendPasswordEmail } from '@/lib/email';

function normalizeOrigin(url) {
  if (!url || typeof url !== 'string') {
    return null;
  }

  return url.replace(/\/$/, '');
}

const resolvedBaseURL =
  normalizeOrigin(process.env.BETTER_AUTH_URL) ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'http://localhost:3000');

const trustedOrigins = Array.from(
  new Set(
    [
      resolvedBaseURL,
      'https://librelinks-mu.vercel.app',
      'https://links.urdadx.com',
      'https://nothinglessthanangels.band',
      'https://www.nothinglessthanangels.band',
    ].filter(Boolean)
  )
);

const githubClientId =
  process.env.GITHUB_CLIENT_ID || process.env.DEV_GITHUB_CLIENT_ID;
const githubClientSecret =
  process.env.GITHUB_CLIENT_SECRET || process.env.DEV_GITHUB_CLIENT_SECRET;

const socialProviders = {
  ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
      }
    : {}),
  ...(githubClientId && githubClientSecret
    ? {
        github: {
          clientId: githubClientId,
          clientSecret: githubClientSecret,
        },
      }
    : {}),
};

const trustedProviders = Object.keys(socialProviders);

export const auth = betterAuth({
  appName: 'Nothing Less Than Angels',
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      if (await getSiteAccess(user.id))
        await sendPasswordEmail({ email: user.email, url });
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async () => {
          throw new APIError('FORBIDDEN', {
            message: 'This site is invite only.',
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          if (!(await getSiteAccess(session.userId))) {
            throw new APIError('FORBIDDEN', {
              message: 'Site access required.',
            });
          }
        },
      },
    },
  },
  baseURL: resolvedBaseURL,
  trustedOrigins,
  database: prismaAdapter(db, {
    provider: 'mongodb',
  }),
  socialProviders,
  user: {
    modelName: 'user',
    fields: {
      emailVerified: 'betterAuthEmailVerified',
    },
  },
  session: {
    modelName: 'session',
  },
  account: {
    modelName: 'account',
    fields: {
      accessToken: 'access_token',
      refreshToken: 'refresh_token',
      idToken: 'id_token',
    },
    accountLinking: {
      enabled: true,
      trustedProviders,
    },
  },
  verification: {
    modelName: 'verification',
  },
  advanced: {
    database: {
      generateId: ({ model }) => {
        if (model === 'user') {
          return false;
        }

        return undefined;
      },
    },
  },
});
