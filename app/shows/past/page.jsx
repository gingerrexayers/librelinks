import Shows from '@/components/shows/shows';
export const metadata = {
  title: { absolute: 'Past Shows | Nothing Less Than Angels' },
  alternates: { canonical: '/shows/past' },
};
export default function Page() {
  return (
    <main className="min-h-screen bg-black px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Shows past />
      </div>
    </main>
  );
}
