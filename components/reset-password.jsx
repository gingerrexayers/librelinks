'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';

export default function ResetPassword() {
  const params = useSearchParams();
  const token = params.get('token');
  const invalid = params.has('error') || !token;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <main className="flex min-h-screen items-center justify-center bg-black p-5">
      <section className="w-full max-w-md rounded-xl border border-[#FBC18B]/40 bg-white p-6">
        <h1 className="text-2xl font-bold">Set your password</h1>
        {invalid ? (
          <p className="my-4">
            This setup link is missing, expired, or invalid. Request a new one
            from sign in.
          </p>
        ) : done ? (
          <p className="my-4">
            Password saved. Sign in with your email and new password.
          </p>
        ) : (
          <form
            className="my-5 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (password !== confirm) {
                setMessage('Passwords must match.');
                return;
              }
              setBusy(true);
              setMessage('');
              try {
                const result = await authClient.resetPassword({
                  token,
                  newPassword: password,
                });
                if (result.error) throw new Error(result.error.message);
                setDone(true);
              } catch (error) {
                setMessage(
                  error.message ||
                    'Unable to set password. Request a new link and try again.'
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="block text-sm">
              New password (12–128 characters)
              <input
                className="mt-1 min-h-[48px] w-full rounded-lg border p-3"
                required
                minLength={12}
                maxLength={128}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Confirm password
              <input
                className="mt-1 min-h-[48px] w-full rounded-lg border p-3"
                required
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            <button
              disabled={busy}
              className="min-h-[48px] w-full rounded-lg bg-black px-4 text-[#FBC18B] disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save password'}
            </button>
            <p role="alert" className="text-sm text-red-700">
              {message}
            </p>
          </form>
        )}
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center underline"
        >
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
