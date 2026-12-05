export const RELEASE_TYPES = ['single', 'EP', 'album'];
export const PLATFORMS = {
  spotify: 'Spotify',
  apple: 'Apple Music',
  bandcamp: 'Bandcamp',
  youtube: 'YouTube Music',
  amazon: 'Amazon Music',
  tidal: 'Tidal',
  deezer: 'Deezer',
  soundcloud: 'SoundCloud',
  custom: 'Custom',
};
export const validId = (id) =>
  typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
export function httpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : '';
  } catch {
    return '';
  }
}
export function validateRelease(input) {
  const fail = (message) => {
    throw Object.assign(new Error(message), { status: 400 });
  };
  if (!input || typeof input !== 'object') fail('Invalid release.');
  const text = (obj, key, max) => {
    const value = obj[key] ?? '';
    if (typeof value !== 'string' || value.length > max)
      fail(`Invalid ${key}.`);
    return value.trim();
  };
  const title = text(input, 'title', 180),
    slug = text(input, 'slug', 100);
  if (!title || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    fail(
      'Add a title and a lowercase slug using letters, numbers and hyphens.'
    );
  if (!RELEASE_TYPES.includes(input.type)) fail('Choose single, EP or album.');
  if (!['draft', 'published'].includes(input.status))
    fail('Choose draft or published.');
  if (typeof input.featured !== 'boolean') fail('Invalid featured setting.');
  const releaseDate = text(input, 'releaseDate', 10);
  if (
    releaseDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ||
      !Number.isFinite(Date.parse(releaseDate)) ||
      new Date(releaseDate).toISOString().slice(0, 10) !== releaseDate)
  )
    fail('Choose a valid release date.');
  const artwork = text(input, 'artwork', 2500000);
  if (
    artwork &&
    !httpUrl(artwork) &&
    !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(artwork)
  )
    fail('Use an HTTP(S) artwork URL or upload PNG, JPEG or WebP.');
  if (input.status === 'published' && !artwork)
    fail('Add release artwork before publishing.');
  const links = input.platformLinks;
  if (!Array.isArray(links) || links.length > 30)
    fail('Add up to 30 platform links.');
  const ids = new Set();
  const platformLinks = links.map((link, sortOrder) => {
    if (
      !link ||
      typeof link !== 'object' ||
      !Object.hasOwn(PLATFORMS, link.platform)
    )
      fail('Choose a valid platform.');
    const id = text(link, 'id', 80),
      customPlatformName = text(link, 'customPlatformName', 100);
    const url = httpUrl(text(link, 'url', 2000));
    if (!id || !/^[\w-]+$/.test(id) || ids.has(id))
      fail('Invalid or duplicate platform link ID.');
    ids.add(id);
    if (!url) fail('Each platform needs an HTTP(S) URL without credentials.');
    if (link.platform === 'custom' && !customPlatformName)
      fail('Add a custom platform name.');
    if (typeof link.enabled !== 'boolean')
      fail('Invalid platform enabled setting.');
    return {
      id,
      platform: link.platform,
      customPlatformName,
      url,
      ctaLabel: text(link, 'ctaLabel', 60),
      sortOrder,
      enabled: link.enabled,
    };
  });
  if (
    input.status === 'published' &&
    !platformLinks.some((link) => link.enabled)
  )
    fail('Enable at least one platform before publishing.');
  return {
    title,
    slug,
    type: input.type,
    artwork,
    releaseDate,
    description: text(input, 'description', 2000).replace(/<[^>]*>/g, ''),
    upc: text(input, 'upc', 50),
    status: input.status,
    featured: input.featured,
    platformLinks,
  };
}
export function publicRelease(release) {
  const { upc: _upc, ...data } = release;
  return {
    ...data,
    artwork: release.artwork?.startsWith('data:')
      ? `/api/releases/${release.id}/artwork?v=${new Date(
          release.updatedAt
        ).getTime()}`
      : release.artwork,
    platformLinks: release.platformLinks
      .filter((link) => link.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
}
export function releaseMetadata(release, origin) {
  const title = `${release.title} — Nothing Less Than Angels`;
  const description =
    release.description ||
    `Listen to ${release.title} by Nothing Less Than Angels.`;
  const url = `${origin}/listen/${release.slug}`;
  const image = new URL(publicRelease(release).artwork, origin).href;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      title,
      description,
      url,
      images: [{ url: image, alt: `${release.title} artwork` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}
