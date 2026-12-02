'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { authClient, signIn } from '@/lib/auth-client';
import GoogleIcon from '@/components/utils/google-icon';

export default function Form() {
  const router = useRouter();
  const oauthError = useSearchParams()?.get('error');
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <div className="space-y-4 bg-gray-50 px-5 py-6 sm:px-10">
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setIsLoading(true);
          setMessage('');
          try {
            const result = recovery
              ? await authClient.requestPasswordReset({
                  email,
                  redirectTo: '/reset-password',
                })
              : await signIn.email({ email, password });
            if (result.error)
              throw new Error(result.error.message || 'Unable to sign in.');
            if (recovery)
              setMessage(
                'If this email has site access, a setup or recovery link will arrive shortly.'
              );
            else {
              queryClient.clear();
              router.push('/admin');
            }
          } catch (error) {
            setMessage(error.message || 'Unable to complete request.');
          } finally {
            setIsLoading(false);
          }
        }}
      >
        <label className="block text-sm font-medium text-slate-800">
          Email
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 min-h-[48px] w-full rounded-lg border border-slate-300 bg-white p-3 text-base"
          />
        </label>
        {!recovery && (
          <label className="block text-sm font-medium text-slate-800">
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-lg border border-slate-300 bg-white p-3 text-base"
            />
          </label>
        )}
        <button
          disabled={isLoading}
          className="min-h-[48px] w-full rounded-lg bg-black px-4 font-semibold text-[#FBC18B] disabled:opacity-50"
        >
          {isLoading
            ? 'Please wait…'
            : recovery
            ? 'Send recovery link'
            : 'Sign in'}
        </button>
      </form>
      <p role="status" className="text-sm text-slate-700">
        {message ||
          (oauthError
            ? 'Unable to sign in. Use an invited account or contact the site owner.'
            : '')}
      </p>
      <button
        className="min-h-[44px] text-sm text-slate-600 underline"
        onClick={() => {
          setRecovery(!recovery);
          setMessage('');
        }}
      >
        {recovery ? 'Back to sign in' : 'Forgot password / need a setup link?'}
      </button>
      <div className="border-t pt-4">
        <button
          disabled={isLoading}
          onClick={async () => {
            setIsLoading(true);
            setMessage('');
            try {
              const result = await signIn.social({
                provider: 'google',
                callbackURL: '/admin',
                errorCallbackURL: '/login',
              });
              if (result.error) throw new Error(result.error.message);
            } catch (error) {
              setMessage(error.message || 'Google sign-in failed.');
              setIsLoading(false);
            }
          }}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold disabled:opacity-50"
        >
          <GoogleIcon /> Continue with Google
        </button>
      </div>
      <p className="text-center text-xs text-slate-500">
        Band team access is invite only.
      </p>
    </div>
  );
}
