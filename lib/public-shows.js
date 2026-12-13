// Transform uploaded flyers inside MongoDB so listing queries never transfer base64 images.
export async function listPublicShows(db, handle) {
  const fields = [
    'date',
    'timezone',
    'city',
    'venue',
    'venueUrl',
    'bill',
    'doorsTime',
    'musicTime',
    'ageRestriction',
    'price',
    'ticketStatus',
    'ticketUrl',
    'eventStatus',
    'accessNotes',
    'notes',
  ];
  const showPipeline = [
    { $sort: { date: 1 } },
    {
      $project: {
        _id: 0,
        id: { $toString: '$_id' },
        ...Object.fromEntries(fields.map((field) => [field, 1])),
        flyerUrl: {
          $cond: [
            {
              $regexMatch: {
                input: { $ifNull: ['$flyerUrl', ''] },
                regex: '^data:',
              },
            },
            {
              $concat: [
                '/api/shows/',
                { $toString: '$_id' },
                '/flyer?v=',
                {
                  $toString: {
                    $convert: {
                      input: '$updatedAt',
                      to: 'long',
                      onError: 0,
                      onNull: 0,
                    },
                  },
                },
              ],
            },
            { $ifNull: ['$flyerUrl', ''] },
          ],
        },
      },
    },
  ];
  return db.user.aggregateRaw({
    pipeline: [
      { $match: { handle } },
      { $limit: 1 },
      {
        $lookup: {
          from: 'Link',
          let: { ownerId: '$_id' },
          pipeline: [
            {
              $match: {
                blockType: 'shows',
                archived: false,
                $expr: { $eq: ['$userId', '$$ownerId'] },
              },
            },
            { $limit: 1 },
            { $project: { _id: 1 } },
          ],
          as: 'visibleBlocks',
        },
      },
      { $match: { 'visibleBlocks.0': { $exists: true } } },
      { $lookup: { from: 'Show', pipeline: showPipeline, as: 'shows' } },
      { $unwind: '$shows' },
      { $replaceRoot: { newRoot: '$shows' } },
    ],
  });
}
