'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import Layout from '@/components/layout/Layout';
import useCurrentUser from '@/hooks/useCurrentUser';

export default function TeamAdmin() {
  const { data: user } = useCurrentUser();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['team'],
    enabled: user?.role === 'owner',
    queryFn: async () => (await axios.get('/api/team')).data,
  });
  const invite = async (name, email) => {
    setBusy(true);
    setMessage('');
    try {
      await axios.post('/api/team', { name, email });
      setMessage(`Setup email sent to ${email}.`);
      setEmail('');
      setName('');
    } catch (error) {
      setMessage(error.response?.data?.error || 'Unable to invite editor.');
    } finally {
      await refetch();
      setBusy(false);
    }
  };
  return (
    <Layout>
      <div className="w-full overflow-y-auto border-r px-4 pb-32 lg:basis-3/5">
        <div className="mx-auto my-8 max-w-[690px]">
          <h1 className="text-2xl font-bold">Team access</h1>
          {user?.role !== 'owner' ? (
            <p className="mt-4">Only the site owner can manage access.</p>
          ) : (
            <>
              <p className="my-4 text-sm text-slate-600">
                Editors can manage all site content and analytics. Account
                deletion and team access stay with you.
              </p>
              {isLoading && <p>Loading team…</p>}
              {isError && (
                <button
                  onClick={() => refetch()}
                  className="min-h-[44px] underline"
                >
                  Unable to load team. Retry
                </button>
              )}
              {data && !data.emailConfigured && (
                <div className="mb-4 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm">
                  Email setup is pending. Create a Resend account, verify your
                  sending domain, and configure RESEND_API_KEY and EMAIL_FROM to
                  enable invitations and password recovery.
                </div>
              )}
              <form
                className="space-y-4 rounded-xl border bg-white p-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  invite(name, email);
                }}
              >
                <label className="block text-sm">
                  Name
                  <input
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 min-h-[48px] w-full rounded-lg border p-3"
                  />
                </label>
                <label className="block text-sm">
                  Email
                  <input
                    required
                    type="email"
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 min-h-[48px] w-full rounded-lg border p-3"
                  />
                </label>
                <button
                  disabled={busy || !data?.emailConfigured}
                  className="min-h-[48px] rounded-lg bg-black px-4 text-white disabled:opacity-40"
                >
                  {busy ? 'Sending…' : 'Invite editor'}
                </button>
              </form>
              <p role="status" className="my-4 text-sm">
                {message}
              </p>
              {data?.members.map((member) => (
                <div
                  key={member.id}
                  className="mb-3 rounded-xl border bg-white p-4"
                >
                  <p className="font-semibold">{member.name}</p>
                  <p className="break-all text-sm text-slate-600">
                    {member.email}
                  </p>
                  <div className="flex flex-wrap gap-4">
                    <button
                      disabled={busy || !data.emailConfigured}
                      className="min-h-[44px] text-sm underline disabled:opacity-40"
                      onClick={() => invite(member.name, member.email)}
                    >
                      Resend setup email
                    </button>
                    <button
                      disabled={busy}
                      className="min-h-[44px] text-sm text-red-700 underline"
                      onClick={async () => {
                        if (
                          !window.confirm(`Revoke access for ${member.email}?`)
                        )
                          return;
                        setBusy(true);
                        try {
                          await axios.delete('/api/team', {
                            data: { id: member.id },
                          });
                          await refetch();
                        } catch {
                          setMessage('Unable to revoke access.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Revoke access
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
