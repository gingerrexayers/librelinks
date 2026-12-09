'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Loader from '@/components/utils/loading-spinner';
import useCurrentUser from '@/hooks/useCurrentUser';
import Preview from '../shared/profile-preview/preview';
import PreviewBtn from '../shared/profile-preview/preview-btn';
import Navbar from './navbar/navbar';

const ADMIN_PATHS = [
  '/admin',
  '/admin/customize',
  '/admin/analytics',
  '/admin/settings',
  '/admin/shows',
  '/admin/releases',
  '/admin/team',
];

const Layout = ({ children, previewSrc, previewTitle }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { data: currentUser, isLoading } = useCurrentUser();

  const isUnauthenticated = !isLoading && !currentUser;
  const requiresOnboarding = !isLoading && currentUser && !currentUser.handle;

  useEffect(() => {
    if (isUnauthenticated) {
      router.replace('/login');
      return;
    }

    if (!requiresOnboarding) {
      return;
    }

    if (ADMIN_PATHS.includes(pathname)) {
      router.replace('/onboarding');
    }
  }, [pathname, isUnauthenticated, requiresOnboarding, router]);

  if (isLoading || isUnauthenticated || requiresOnboarding) {
    return (
      <Loader
        message={'Loading...'}
        bgColor="black"
        textColor="black"
        fullPage
      />
    );
  }

  return (
    <>
      <section
        className="fixed inset-0 overflow-hidden bg-[#F9FAFB] text-slate-900"
        style={{ colorScheme: 'light' }}
      >
        <Navbar showName={false} isHomePage={false} />
        <main className="bg-[#F9FAFB] flex flex-row h-[calc(100dvh-130px)] xl:h-[calc(100dvh-64px)] z-0 ">
          {children}
          {pathname !== '/admin/analytics' && (
            <div className="hidden lg:my-auto lg:block lg:basis-2/5 pl-4">
              <Preview src={previewSrc} title={previewTitle} />
            </div>
          )}

          <PreviewBtn src={previewSrc} title={previewTitle} />
        </main>
      </section>
    </>
  );
};

export default Layout;
