/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { db } from '@/lib/db';
import { publicRelease } from '@/lib/releases';
import MusicShell from '@/components/releases/music-shell';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Music',
  description:
    'Music by Nothing Less Than Angels. Listen, download, and support the band.',
  alternates: { canonical: '/music' },
};
export default async function Page() {
  const releases = (
    await db.release.findMany({
      where: { status: 'published' },
      orderBy: [{ releaseDate: 'desc' }, { createdAt: 'desc' }],
    })
  ).map(publicRelease);
  const featured = releases.find((release) => release.featured);
  const card = (release, prominent = false) => (
    <Link
      href={`/listen/${release.slug}`}
      className={`release-platform release-card block min-w-0 rounded-md border-2 p-4 ${
        prominent ? 'mx-auto mb-8 max-w-[440px]' : ''
      }`}
      key={release.id}
    >
      {prominent && (
        <p className="mb-3 font-mono text-xs uppercase tracking-widest">
          Featured release
        </p>
      )}
      <img
        src={release.artwork}
        alt={`${release.title} artwork`}
        width="500"
        height="500"
        loading={prominent ? 'eager' : 'lazy'}
        className="aspect-square w-full object-cover"
      />
      <h2 className="release-title mt-3 break-words text-xl">{release.title}</h2>
      <p className="font-mono text-sm">
        {release.type}
        {release.releaseDate && ` · ${release.releaseDate}`}{' '}
        <span aria-hidden="true">↗</span>
      </p>
    </Link>
  );
  return (
    <MusicShell>
      <h1
        className="mb-6 text-center text-3xl font-bold"
        style={{ fontFamily: 'Coertschriftromaans, serif' }}
      >
        Music
      </h1>
      {featured && card(featured, true)}
      <div className="grid min-w-0 grid-cols-1 gap-5 sm:grid-cols-2">
        {releases
          .filter((release) => release.id !== featured?.id)
          .map((release) => card(release))}
      </div>
      {!releases.length && (
        <p className="py-12 text-center font-mono">
          No releases published yet.
        </p>
      )}
    </MusicShell>
  );
}
