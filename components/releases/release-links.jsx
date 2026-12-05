'use client';
import { useEffect, useRef } from 'react';
import {
  FaSpotify,
  FaApple,
  FaBandcamp,
  FaYoutube,
  FaAmazon,
  FaSoundcloud,
  FaLink,
} from 'react-icons/fa';
import { SiTidal, SiDeezer } from 'react-icons/si';
import { PLATFORMS } from '@/lib/releases';
import { releaseCampaign, trackRelease } from '@/lib/track-release';
const icons = {
  spotify: FaSpotify,
  apple: FaApple,
  bandcamp: FaBandcamp,
  youtube: FaYoutube,
  amazon: FaAmazon,
  tidal: SiTidal,
  deezer: SiDeezer,
  soundcloud: FaSoundcloud,
  custom: FaLink,
};
export default function ReleaseLinks({ releaseId, links, preview = false }) {
  const viewed = useRef(false);
  const incoming = useRef(null);
  useEffect(() => {
    if (preview || viewed.current) return;
    viewed.current = true;
    incoming.current = releaseCampaign();
    trackRelease({ releaseId, kind: 'view', ...incoming.current });
  }, [releaseId, preview]);
  return (
    <div className="space-y-3">
      {links.map((link) => {
        const Icon = icons[link.platform] || FaLink;
        const name =
          link.platform === 'custom'
            ? link.customPlatformName
            : PLATFORMS[link.platform];
        return (
          <a
            key={link.id}
            href={link.url}
            rel="noopener noreferrer"
            onClick={() => {
              if (!preview)
                trackRelease({
                  releaseId,
                  kind: 'click',
                  linkId: link.id,
                  ...(incoming.current || releaseCampaign()),
                });
            }}
            className="release-platform flex min-h-[60px] w-full min-w-0 items-center gap-3 rounded-md border-2 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <Icon aria-hidden="true" className="h-6 w-6 shrink-0" />
            <span className="min-w-0 flex-1 break-words font-semibold">
              {name}
            </span>
            <span className="max-w-[45%] break-words text-right font-mono text-sm">
              {link.ctaLabel ||
                (link.platform === 'bandcamp' ? 'Buy / Listen' : 'Listen')}{' '}
              <span aria-hidden="true">↗</span>
            </span>
          </a>
        );
      })}
    </div>
  );
}
