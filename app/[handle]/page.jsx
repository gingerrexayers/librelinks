import { notFound, permanentRedirect } from 'next/navigation';
import { ProfilePage, profileMetadata } from '@/lib/profile-page';
import { siteConfig } from '@/config/site';

// Only cache the configured public profile; unknown handles must not create ISR entries.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ handle: siteConfig.rootHandle }];
}

export async function generateMetadata({ params }) {
  const { handle } = await params;
  return profileMetadata(handle.trim().toLowerCase());
}

export default async function Page({ params }) {
  const { handle } = await params;
  const canonicalHandle = handle.trim().toLowerCase();
  if (!canonicalHandle) notFound();
  if (handle !== canonicalHandle) {
    permanentRedirect(`/${canonicalHandle}`);
  }
  return <ProfilePage handle={canonicalHandle} />;
}
