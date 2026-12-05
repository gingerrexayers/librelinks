import ReleasesAdmin from '@/components/releases/releases-admin';
export const metadata = {
  title: 'Manage releases',
  robots: { index: false, follow: false },
};
export default function Page() {
  return <ReleasesAdmin />;
}
