import { db } from '@/lib/db';
import { siteConfig } from '@/config/site';
export const dynamic = 'force-dynamic';
export default async function sitemap() {
  const releases = await db.release.findMany({
    where: { status: 'published' },
    select: { slug: true, updatedAt: true },
  });
  return [
    { url: siteConfig.url },
    { url: `${siteConfig.url}/music` },
    ...releases.map((release) => ({
      url: `${siteConfig.url}/listen/${release.slug}`,
      lastModified: release.updatedAt,
    })),
  ];
}
