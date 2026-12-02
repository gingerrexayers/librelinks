import { Suspense } from 'react';
import ResetPassword from '@/components/reset-password';
export const metadata = { title: 'Set password', robots: { index: false } };
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ResetPassword />
    </Suspense>
  );
}
