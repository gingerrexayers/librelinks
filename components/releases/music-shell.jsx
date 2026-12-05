/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import Logotype from '@/components/utils/logotype';
import { loadPublicProfile } from '@/lib/public-profile';
import { siteConfig } from '@/config/site';
import { resolveThemePalette, themes } from '@/utils/themes';
export default async function MusicShell({ children }) {
  const profile = await loadPublicProfile(siteConfig.rootHandle);
  const palette =
    resolveThemePalette(profile?.themePalette)?.palette ||
    themes.find((theme) => theme.name === 'Coffee').palette;
  return (
    <section
      className="music-shell flex min-h-[100dvh] w-full min-w-0 flex-col overflow-x-clip"
      style={{
        '--music-bg': palette[0],
        '--music-surface': palette[1],
        '--music-ink': palette[2],
        '--music-accent': palette[3],
      }}
    >
      <header className="mx-auto w-full max-w-[480px] px-5 pb-4 pt-5 sm:pt-8">
        <Link
          href="/"
          aria-label="Nothing Less Than Angels home"
          className="relative block"
        >
          <Logotype className="h-auto w-full" />
          <span className="absolute bottom-[12%] left-1/2 w-[72%] -translate-x-1/2 truncate text-center font-mono text-[clamp(8px,2.6vw,12px)] uppercase tracking-wider">
            {profile?.bio || siteConfig.description}
          </span>
        </Link>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-3xl flex-1 px-5">
        {children}
      </main>
      <nav
        aria-label="Band website"
        className="flex flex-wrap justify-center gap-6 px-5 py-8 font-mono text-sm underline underline-offset-4"
      >
        <Link href="/">Band website</Link>
        <Link href="/#shows">Upcoming shows</Link>
        <Link href="/music">All music</Link>
      </nav>
      {profile?.image && (
        <footer
          className="mt-auto border-t-2"
          style={{ borderColor: 'var(--music-accent)' }}
        >
          <img
            src={profile.image}
            alt="Nothing Less Than Angels band photo"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="block h-auto w-full"
          />
        </footer>
      )}
    </section>
  );
}
