'use client';
import useCurrentUser from '@/hooks/useCurrentUser';
import ProfilePage from '@/views/profile';
import { X } from 'lucide-react';

// Use the live renderer so blocks, typography and mobile spacing match the site.
export default function PreviewMobile({
  close,
  src,
  title = 'Website preview',
}) {
  const { data: currentUser } = useCurrentUser();
  return (
    <div className="h-full w-full overflow-y-auto overflow-x-clip">
      {src ? (
        <iframe src={src} title={title} className="h-full w-full border-0" />
      ) : (
        currentUser && (
          <ProfilePage
            handle={currentUser.handle}
            isIframe
            initialUser={currentUser}
          />
        )
      )}
      <button
        type="button"
        aria-label="Close preview"
        onClick={close}
        className="fixed bottom-4 left-1/2 z-50 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border border-black bg-[#FBC18B] text-black shadow-lg"
      >
        <X size={24} />
      </button>
    </div>
  );
}
