// Transform uploaded flyers inside MongoDB so listing queries never transfer base64 images.
export async function listPublicShows(db) {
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
  return db.show.aggregateRaw({
    pipeline: [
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
    ],
  });
}
