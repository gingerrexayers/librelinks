import '@/styles/globals.css';
import { siteConfig } from '@/config/site';
import Providers from './providers';

export const metadata = {
  icons: {
    icon: [
      { url: '/logomark.svg?v=nlta-2', type: 'image/svg+xml', sizes: 'any' },
      { url: '/favicon-32x32.png?v=nlta-2', type: 'image/png', sizes: '32x32' },
      { url: '/logomark.png?v=nlta-2', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/favicon.ico?v=nlta-2',
    apple: {
      url: '/apple-touch-icon.png?v=nlta-2',
      sizes: '180x180',
      type: 'image/png',
    },
  },
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.title,
    template: '%s | Nothing Less Than Angels',
  },
  description: siteConfig.description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: siteConfig.url,
    siteName: 'Nothing Less Than Angels',
    title: siteConfig.title,
    description: siteConfig.description,
    images: [{ url: siteConfig.ogImage, alt: siteConfig.description }],
  },
  twitter: {
    card: 'summary_large_image',
    site: siteConfig.twitterHandle,
    creator: siteConfig.twitterHandle,
    title: siteConfig.title,
    description: siteConfig.description,
    images: [siteConfig.ogImage],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
