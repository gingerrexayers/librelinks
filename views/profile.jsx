'use client';

/* eslint-disable @next/next/no-img-element */
import LinkCard from '@/components/core/user-profile/links-card';
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import toast from 'react-hot-toast';
import useUser from '@/hooks/useUser';
import Loader from '@/components/utils/loading-spinner';
import NotFound from '@/components/utils/not-found';
import Logotype from '@/components/utils/logotype';
import useLinks from '@/hooks/useLinks';
import { SocialCards } from '@/components/core/user-profile/social-cards';
import { Drawer } from 'vaul';
import useMediaQuery from '@/hooks/use-media-query';
import ProfileBlock from '@/components/blocks/profile-block';
import { resolveThemePalette } from '@/utils/themes';

const LOCAL_LOCATION_FALLBACK = {
  countryCode: 'GH',
  city: 'Accra',
};

function isHexColor(value) {
  return (
    typeof value === 'string' &&
    /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())
  );
}

function getColorScheme(hex) {
  if (!isHexColor(hex)) {
    return 'light';
  }

  const normalized = hex.replace('#', '').trim();
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  return luminance < 0.5 ? 'dark' : 'light';
}

function getThemePrimary(themePalette) {
  const primary = resolveThemePalette(themePalette)?.palette?.[0];
  return isHexColor(primary) ? primary.trim() : '';
}

const ProfilePage = ({
  handle,
  isIframe = false,
  initialUser = null,
  initialLinks = null,
} = {}) => {
  const normalizedHandle =
    typeof handle === 'string' ? handle.trim().toLowerCase() : undefined;
  const [previewUserOverride, setPreviewUserOverride] = useState(null);
  const [isBioDrawerOpen, setIsBioDrawerOpen] = useState(false);
  const [isBioTruncated, setIsBioTruncated] = useState(false);
  const bioRef = useRef(null);
  const pendingViews = useRef(new Set());

  const { isMobile } = useMediaQuery();

  const {
    data: fetchedUser,
    isLoading: isUserLoading,
    isFetching: isUserFetching,
  } = useUser(normalizedHandle, {
    initialData: initialUser ?? undefined,
  });

  const { data: userLinks, isFetching: isLinksFetching } = useLinks(
    fetchedUser?.id,
    {
      initialData: initialLinks ?? undefined,
    }
  );

  const queryClient = useQueryClient();
  const [, setIsDataLoaded] = useState(false);
  const sourceBio = previewUserOverride?.bio ?? fetchedUser?.bio ?? '';

  const mutation = useMutation(
    async (id) => {
      await axios.patch(`/api/analytics/clicks/${id}`);
    },
    {
      onError: (error) => {
        toast.error(
          (error.response && error.response.data.message) || 'An error occurred'
        );
      },
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['links', fetchedUser?.id] });
      },
    }
  );

  const handleRegisterClick = (id) => {
    const link = userLinks?.find((item) => item.id === id);
    if (
      !link ||
      link.archived ||
      isIframe ||
      new URLSearchParams(window.location.search).has('isIframe')
    ) {
      return;
    }

    // Send independently of our analytics request, without delaying navigation.
    try {
      if (typeof window.fbq === 'function') {
        window.fbq('trackCustom', 'LinkClick', {
          link_id: link.id,
          link_title: link.title,
          link_url: link.url,
          link_type: link.isSocial ? 'social' : 'button',
        });
      }
    } catch {
      // A blocked or unavailable pixel must not interrupt link clicks.
    }
    mutation.mutate(id);
  };

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.type === 'preview-update' && event.data.payload) {
        setPreviewUserOverride((currentOverride) => ({
          ...currentOverride,
          ...event.data.payload,
        }));
      }

      queryClient.invalidateQueries({ queryKey: ['shows'] });
      queryClient.invalidateQueries({ queryKey: ['links'] });
      queryClient.invalidateQueries({ queryKey: ['user', normalizedHandle] });
    };

    window.addEventListener('message', handleMessage);

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [normalizedHandle, queryClient]);

  useEffect(() => {
    if (fetchedUser && userLinks) {
      setIsDataLoaded(true);
    }
  }, [fetchedUser, userLinks]);

  useEffect(() => {
    if (!fetchedUser) {
      return;
    }

    setPreviewUserOverride(null);
  }, [fetchedUser]);

  useEffect(() => {
    if (
      !normalizedHandle ||
      isIframe ||
      new URLSearchParams(window.location.search).has('isIframe')
    ) {
      return;
    }

    const trackingPayload = getBrowserTrackingPayload();
    const trackingKey = `profile-view:${normalizedHandle}:${
      trackingPayload.campaignSource || 'unattributed'
    }`;
    if (
      window.sessionStorage.getItem(trackingKey) ||
      pendingViews.current.has(trackingKey)
    ) {
      return;
    }

    pendingViews.current.add(trackingKey);

    const trackView = async () => {
      try {
        await axios.post(`/api/users/${normalizedHandle}`, trackingPayload);
        window.sessionStorage.setItem(trackingKey, 'tracked');
      } catch {
        pendingViews.current.delete(trackingKey);
      }
    };

    trackView();
  }, [isIframe, normalizedHandle]);

  useEffect(() => {
    const checkBioTruncation = () => {
      if (!bioRef.current || !sourceBio) {
        setIsBioTruncated(false);
        return;
      }

      const element = bioRef.current;
      setIsBioTruncated(element.scrollWidth > element.clientWidth);
    };

    checkBioTruncation();
    window.addEventListener('resize', checkBioTruncation);

    return () => {
      window.removeEventListener('resize', checkBioTruncation);
    };
  }, [sourceBio]);

  const pageBackground = getThemePrimary(
    previewUserOverride?.themePalette || fetchedUser?.themePalette
  );

  useEffect(() => {
    if (isIframe || !pageBackground) {
      return;
    }

    const root = document.documentElement;
    const { body } = document;
    const previousHtmlBackground = root.style.backgroundColor;
    const previousBodyBackground = body.style.backgroundColor;
    const previousColorScheme = root.style.colorScheme;

    root.style.backgroundColor = pageBackground;
    body.style.backgroundColor = pageBackground;
    root.style.colorScheme = getColorScheme(pageBackground);

    return () => {
      root.style.backgroundColor = previousHtmlBackground;
      body.style.backgroundColor = previousBodyBackground;
      root.style.colorScheme = previousColorScheme;
    };
  }, [isIframe, pageBackground]);

  if (isUserLoading && !initialUser) {
    return (
      <>
        {!isIframe && <ProfileDocumentHead themePrimary={pageBackground} />}
        <div
          className="min-h-screen min-h-[100dvh] w-full"
          style={pageBackground ? { background: pageBackground } : undefined}
        >
          <Loader
            message={'Loading...'}
            bgColor="black"
            textColor="black"
            fullPage
          />
        </div>
      </>
    );
  }

  if (!fetchedUser?.id) {
    return <NotFound />;
  }

  const displayUser = previewUserOverride
    ? {
        ...fetchedUser,
        ...previewUserOverride,
      }
    : fetchedUser;

  const buttonStyle = displayUser?.buttonStyle;
  const palette = resolveThemePalette(displayUser?.themePalette);
  const theme = {
    primary: pageBackground || palette?.palette?.[0],
    secondary: palette?.palette?.[1],
    accent: palette?.palette?.[2],
    neutral: palette?.palette?.[3],
  };

  return (
    <>
      {!isIframe && <ProfileDocumentHead themePrimary={theme.primary} />}
      <section
        style={{
          background: theme.primary,
          color: theme.accent,
          colorScheme: getColorScheme(theme.primary),
        }}
        className="flex min-h-screen min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip font-sans"
      >
        <div className="flex items-center w-full mt-4 flex-col mx-auto max-w-3xl justify-center px-5 sm:px-10 lg:px-8 lg:mt-16">
          {(isLinksFetching || isUserFetching) && (
            <div className="absolute -top-5 left-2">
              <Loader
                strokeWidth={7}
                width={15}
                height={15}
                bgColor={theme.accent}
              />
            </div>
          )}
          <div className="relative mt-4 mb-3 w-full max-w-[480px]">
            <Logotype
              style={{ color: theme.accent }}
              className="block h-auto w-full"
            />
            {displayUser?.bio && (
              <p
                ref={bioRef}
                style={{ color: theme.accent }}
                className="absolute bottom-[12%] left-1/2 w-[72%] -translate-x-1/2 truncate text-center font-mono text-[clamp(9px,3vw,12px)] uppercase leading-tight tracking-wider"
              >
                {displayUser?.bio}
              </p>
            )}
          </div>
          {displayUser?.bio &&
            isBioTruncated &&
            (isMobile ? (
              <Drawer.Root
                open={isBioDrawerOpen}
                onOpenChange={setIsBioDrawerOpen}
                shouldScaleBackground
              >
                <Drawer.Trigger asChild>
                  <button
                    style={{ color: theme.accent }}
                    className="mb-4 text-xs underline underline-offset-4 lg:text-sm"
                    type="button"
                  >
                    View full bio
                  </button>
                </Drawer.Trigger>
                <Drawer.Portal>
                  <Drawer.Overlay className="fixed inset-0 bg-black/40" />
                  <Drawer.Content
                    aria-describedby={undefined}
                    className="bg-white p-6 flex flex-col rounded-t-2xl h-[45%] mt-24 fixed bottom-0 left-0 right-0"
                  >
                    <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-zinc-300 mb-6" />
                    <Drawer.Title className="text-lg font-semibold text-slate-900 mb-3">
                      Bio
                    </Drawer.Title>
                    <p className="text-slate-700 whitespace-pre-wrap break-words overflow-y-auto">
                      {displayUser?.bio}
                    </p>
                  </Drawer.Content>
                </Drawer.Portal>
              </Drawer.Root>
            ) : (
              <Dialog.Root>
                <Dialog.Trigger asChild>
                  <button
                    style={{ color: theme.accent }}
                    className="mb-4 text-xs underline underline-offset-4 lg:text-sm"
                    type="button"
                  >
                    View full bio
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 backdrop-blur-sm bg-gray-800 bg-opacity-50 sm:w-full" />
                  <Dialog.Content className="contentShow fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 sm:p-8 lg:max-w-3xl w-[350px] sm:w-[500px] shadow-lg md:max-w-lg max-md:max-w-lg focus:outline-none">
                    <Dialog.Title className="text-lg font-semibold text-slate-900 mb-3">
                      Bio
                    </Dialog.Title>
                    <p className="text-slate-700 whitespace-pre-wrap break-words max-h-[300px] overflow-y-auto">
                      {displayUser?.bio}
                    </p>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            ))}
          <div className="flex flex-wrap justify-center gap-2 mb-8 lg:w-fit lg:gap-4">
            {userLinks
              ?.filter((link) => link.isSocial && !link.archived)
              .map(({ id, title, url }) => {
                return (
                  <SocialCards
                    key={title}
                    title={title}
                    url={url}
                    color={theme.accent}
                    registerClicks={() => handleRegisterClick(id)}
                  />
                );
              })}
          </div>
          {userLinks
            ?.filter((link) => !link.isSocial && !link.archived)
            .map(({ id, ...link }) =>
              link.blockType ? (
                <ProfileBlock
                  key={id}
                  block={{ id, ...link }}
                  isPreview={isIframe}
                />
              ) : (
                <LinkCard
                  buttonStyle={buttonStyle}
                  theme={theme}
                  id={id}
                  key={id}
                  {...link}
                  registerClicks={() => handleRegisterClick(id)}
                />
              )
            )}

          {userLinks?.length === 0 && (
            <div className="flex justify-center">
              <h3
                style={{ color: theme.neutral }}
                className="pt-8 text-md text-white font-semibold lg:text-2xl"
              >
                No links added yet
              </h3>
            </div>
          )}
        </div>
        {displayUser?.image && (
          <footer className="mt-auto w-full pt-10 lg:pt-16">
            <div
              className="w-full overflow-hidden border-t-2"
              style={{ borderColor: theme.neutral }}
            >
              <img
                src={displayUser.image}
                referrerPolicy="no-referrer"
                alt="Nothing Less Than Angels band photo"
                loading="lazy"
                decoding="async"
                className="block h-auto w-full"
              />
            </div>
          </footer>
        )}
      </section>
    </>
  );
};

function getBrowserTrackingPayload() {
  const hostname = window.location.hostname;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cityFromTimezone = timezone?.split('/').pop()?.replace(/_/g, ' ');
  const isTouchDevice = navigator.maxTouchPoints > 0;
  const userAgent = navigator.userAgent.toLowerCase();

  let browserDevice = 'desktop';
  if (/ipad|tablet/.test(userAgent)) {
    browserDevice = 'tablet';
  } else if (/iphone|android.+mobile|mobile/.test(userAgent) || isTouchDevice) {
    browserDevice = 'mobile';
  }

  const browserLocation = {
    hostname,
    city: cityFromTimezone || LOCAL_LOCATION_FALLBACK.city,
    countryCode:
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname.endsWith('.local')
        ? LOCAL_LOCATION_FALLBACK.countryCode
        : undefined,
  };

  return {
    browserDevice,
    browserLocation,
    browserReferrer: document.referrer,
    campaignSource: new URLSearchParams(window.location.search).get(
      'utm_source'
    ),
  };
}

function ProfileDocumentHead({ themePrimary }) {
  return themePrimary ? (
    <>
      <meta name="theme-color" content={themePrimary} />
      <meta name="color-scheme" content={getColorScheme(themePrimary)} />
      <style>{`html,body{background:${themePrimary};min-height:100%;color-scheme:${getColorScheme(
        themePrimary
      )}}`}</style>
    </>
  ) : null;
}

export default ProfilePage;
