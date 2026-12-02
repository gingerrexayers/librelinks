'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { authClient } from '@/lib/auth-client';

export default function AccountPassword() {
  const { data, refetch } = useQuery({
    queryKey: ['account-password'],
    queryFn: async () => (await axios.get('/api/account/password')).data,
  });
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <section className="mx-auto my-8 max-w-[690px] rounded-xl border bg-white p-6">
      <h2 className="text-xl font-semibold">Your sign-in</h2>
      <p className="mt-2 text-sm text-slate-600">
        {data?.email} · Password changes apply to your own account.
      </p>
      <p className="mt-2 text-sm text-slate-500">
        Google stays available. After setting a password, verify it by signing
        in in a private window.
      </p>
      {data && (
        <form
          className="mt-4 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setMessage('');
            try {
              if (data.hasPassword) {
                const result = await authClient.changePassword({
                  currentPassword,
                  newPassword: password,
                  revokeOtherSessions: true,
                });
                if (result.error) throw new Error(result.error.message);
              } else await axios.post('/api/account/password', { password });
              setPassword('');
              setCurrentPassword('');
              await refetch();
              setMessage('Password saved.');
            } catch (error) {
              setMessage(
                error.response?.data?.error ||
                  error.message ||
                  'Unable to set password.'
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {data.hasPassword && (
            <label className="block text-sm">
              Current password
              <input
                className="mt-1 min-h-[48px] w-full rounded-lg border p-3"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
          )}
          <label className="block text-sm">
            New password (12–128 characters)
            <input
              className="mt-1 min-h-[48px] w-full rounded-lg border p-3"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button
            disabled={busy}
            className="min-h-[44px] rounded-lg bg-black px-4 text-white disabled:opacity-50"
          >
            {busy
              ? 'Saving…'
              : data.hasPassword
              ? 'Change password'
              : 'Set password'}
          </button>
        </form>
      )}
      <p role="status" className="mt-3 text-sm">
        {message}
      </p>
    </section>
  );
}
