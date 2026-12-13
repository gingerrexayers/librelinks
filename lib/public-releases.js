// Replace embedded artwork in MongoDB before transferring the page data.
// The image endpoint remains responsible for checking publication/access.
export async function findPublicRelease(db, where) {
  const rows = await db.release.aggregateRaw({
    pipeline: [
      { $match: { ...where, status: 'published' } },
      { $limit: 1 },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          title: 1,
          slug: 1,
          type: 1,
          description: 1,
          releaseDate: 1,
          status: 1,
          featured: 1,
          platformLinks: 1,
          artwork: {
            $cond: [
              { $regexMatch: { input: '$artwork', regex: '^data:' } },
              {
                $concat: [
                  '/api/releases/',
                  { $toString: '$_id' },
                  '/artwork?v=',
                  { $toString: { $toLong: '$updatedAt' } },
                ],
              },
              '$artwork',
            ],
          },
        },
      },
    ],
  });
  return rows[0];
}
