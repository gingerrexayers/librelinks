import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { loadReleasePreview } from '@/lib/release-preview';
import { publicRelease } from '@/lib/releases';
import ReleasePage from '@/components/releases/release-page';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Release preview',
  robots: { index: false, follow: false },
  openGraph: { images: [] },
  twitter: { images: [] },
};
export default async function Page({ params }) {
  let release;
  try {
    release = await loadReleasePreview((await params).id, await headers());
  } catch (error) {
    if (error.status === 401) redirect('/login');
    if (error.status === 403) notFound();
    throw error;
  }
  if (!release) notFound();
  return <ReleasePage release={publicRelease(release)} preview />;
}
