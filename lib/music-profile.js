import { cache } from 'react';
import { db } from '@/lib/db';
import { siteConfig } from '@/config/site';

// Music pages only need these fields, not the profile's links/block configs.
export const loadMusicProfile = cache(() =>
  db.user.findUnique({
    where: { handle: siteConfig.rootHandle },
    select: { bio: true, image: true, themePalette: true },
  })
);
