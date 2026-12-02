import { notFound } from 'next/navigation';
import Script from 'next/script';
import { loadPublicProfile } from '@/lib/public-profile';
import { siteConfig } from '@/config/site';
import Profile from '@/views/profile';

export async function profileMetadata(handle) {
  const user = await loadPublicProfile(handle);
  if (!user) return { title: 'Page Not Found' };
  const title = user.name || user.handle;
  const description = user.bio || `${title}'s page.`;
  const url =
    handle === siteConfig.rootHandle
      ? siteConfig.url
      : `${siteConfig.url}/${handle}`;
  // Social crawlers need a public image URL; uploaded data URLs are not fetchable.
  const image =
    user.image?.startsWith('https://') || user.image?.startsWith('http://')
      ? user.image
      : siteConfig.ogImage;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'profile',
      title,
      description,
      url,
      images: [{ url: image, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export async function ProfilePage({ handle }) {
  const profile = await loadPublicProfile(handle);
  if (!profile?.id) notFound();
  const user = JSON.parse(JSON.stringify(profile));
  const links = user.links || [];
  return (
    <>
      <Profile handle={handle} initialUser={user} initialLinks={links} />
      <Script id="meta-pixel" strategy="afterInteractive">
        {`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '2168851430386130');
          fbq('track', 'PageView');
        `}
      </Script>
      <noscript>
        {/* Meta's tracking beacon must remain a plain image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          src="https://www.facebook.com/tr?id=2168851430386130&ev=PageView&noscript=1"
          alt=""
        />
      </noscript>
    </>
  );
}
