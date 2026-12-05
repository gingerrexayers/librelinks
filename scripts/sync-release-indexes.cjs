// Additive, idempotent MongoDB migration. No release records or drafts are seeded.
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
const collections = [
  [
    'Release',
    [
      { key: { slug: 1 }, name: 'Release_slug_key', unique: true },
      {
        key: { status: 1, releaseDate: 1 },
        name: 'Release_status_releaseDate_idx',
      },
    ],
  ],
  [
    'ReleaseSlug',
    [
      { key: { slug: 1 }, name: 'ReleaseSlug_slug_key', unique: true },
      { key: { releaseId: 1 }, name: 'ReleaseSlug_releaseId_idx' },
    ],
  ],
  [
    'ReleaseEvent',
    [
      {
        key: { releaseId: 1, createdAt: 1 },
        name: 'ReleaseEvent_releaseId_createdAt_idx',
      },
    ],
  ],
];
async function main() {
  for (const [createIndexes, indexes] of collections) {
    await db.$runCommandRaw({ createIndexes, indexes });
    console.log(`Verified ${createIndexes} indexes.`);
  }
}
main()
  .catch(() => {
    console.error(
      'Unable to sync release indexes. Check database connectivity and index permissions.'
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
