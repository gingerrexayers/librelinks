import { notFound, permanentRedirect } from 'next/navigation';
import { loadPublishedRelease } from '@/lib/release-data';
import { publicRelease, releaseMetadata } from '@/lib/releases';
import { siteConfig } from '@/config/site';
import ReleasePage from '@/components/releases/release-page';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const release = await loadPublishedRelease((await params).slug);
  if (!release)
    return {
      title: 'Release not found',
      robots: { index: false, follow: false },
    };
  return releaseMetadata(release, siteConfig.url);
}
export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const release = await loadPublishedRelease(slug);
  if (!release) notFound();
  if (release.slug !== slug) {
    const incoming = await searchParams;
    const campaign = new URLSearchParams();
    for (const key of [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
    ])
      if (typeof incoming[key] === 'string') campaign.set(key, incoming[key]);
    permanentRedirect(
      `/listen/${release.slug}${campaign.size ? `?${campaign}` : ''}`
    );
  }
  return <ReleasePage release={publicRelease(release)} />;
}
