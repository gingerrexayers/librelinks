/* eslint-disable @next/next/no-img-element */
import MusicShell from './music-shell';
import ReleaseLinks from './release-links';
export default function ReleasePage({ release, preview = false }) {
  return (
    <MusicShell>
      <article className="mx-auto max-w-[440px] pb-4">
        {preview && (
          <p role="status" className="mb-4 border p-3 font-mono text-sm">
            Admin preview · {release.status} · analytics disabled
          </p>
        )}
        {release.artwork ? (
          <img
            src={release.artwork}
            alt={`${release.title} artwork`}
            width="1000"
            height="1000"
            fetchPriority="high"
            className="mx-auto aspect-square w-full max-w-[280px] border object-cover sm:max-w-[340px]"
          />
        ) : (
          <div className="mx-auto aspect-square max-w-[280px] border p-6">
            Add release artwork
          </div>
        )}
        <div className="pb-5 pt-4 text-center">
          <p className="font-mono text-xs uppercase tracking-widest">
            {release.type}
            {release.releaseDate && (
              <>
                {' '}
                ·{' '}
                <time dateTime={release.releaseDate}>
                  {new Date(
                    `${release.releaseDate}T12:00:00Z`
                  ).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    timeZone: 'UTC',
                  })}
                </time>
              </>
            )}
          </p>
          <h1
            className="mt-1 break-words text-3xl font-bold"
            style={{ fontFamily: 'Coertschriftromaans, serif' }}
          >
            {release.title}
          </h1>
        </div>
        <ReleaseLinks
          key={release.id}
          releaseId={release.id}
          links={release.platformLinks}
          preview={preview}
        />
        {release.description && (
          <p className="mt-5 whitespace-pre-line break-words text-center text-sm leading-relaxed">
            {release.description}
          </p>
        )}
      </article>
    </MusicShell>
  );
}
