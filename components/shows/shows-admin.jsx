'use client';
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import toast from 'react-hot-toast';
import Layout from '@/components/layout/Layout';
import { TICKET_STATES, EVENT_STATES, isPastShow } from '@/lib/shows';
import { signalIframe } from '@/utils/helpers';

const blank = () => ({
  date: '',
  city: '',
  venue: '',
  timezone: 'America/Los_Angeles',
  venueUrl: '',
  bill: [],
  doorsTime: '',
  musicTime: '',
  ageRestriction: '',
  price: '',
  ticketStatus: 'door-only',
  ticketUrl: '',
  eventStatus: 'scheduled',
  accessNotes: [],
  notes: '',
  flyerUrl: '',
});
const inputClass =
  'mt-1 w-full min-w-0 max-w-full min-h-[48px] rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 focus:border-orange-500 focus:outline-none';

async function readFlyer(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw new Error('Choose a PNG, JPEG or WebP image.');
  if (file.size > 20 * 1024 * 1024)
    throw new Error('Choose an image under 20 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.86);
    if (data.length > 2500000)
      throw new Error('This image is too large. Try a smaller version.');
    return data;
  } finally {
    bitmap.close();
  }
}

export default function ShowsAdmin() {
  const editorRef = useRef(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [past, setPast] = useState(false);
  const queryClient = useQueryClient();
  const {
    data: shows = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin-shows'],
    queryFn: async () => (await axios.get('/api/shows?admin=true')).data,
  });
  const set = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };
  const open = (show) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    setDraft(show ? { ...blank(), ...show } : blank());
    setDirty(false);
    setError('');
    editorRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const close = () => {
    if (!dirty || window.confirm('Discard unsaved changes?')) {
      setDraft(null);
      setDirty(false);
    }
  };
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-shows'] });
    await queryClient.invalidateQueries({ queryKey: ['shows'] });
    signalIframe();
  };
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (draft.id) await axios.put('/api/shows', draft);
      else await axios.post('/api/shows', draft);
      await refresh();
      setDraft(null);
      setDirty(false);
      toast.success('Show published');
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Unable to save show. Your edits are still here.'
      );
    } finally {
      setSaving(false);
    }
  };
  const field = (key, label, props = {}) => (
    <div className="min-w-0" key={key}>
      <label htmlFor={`show-${key}`} className="block text-sm font-medium">
        {label}
      </label>
      <input
        {...props}
        id={`show-${key}`}
        aria-describedby={key === 'date' ? 'show-date-hint' : undefined}
        className={`${inputClass} ${key === 'date' ? 'show-date-input' : ''}`}
        value={draft[key] || ''}
        onChange={(event) => set(key, event.target.value)}
      />
      {key === 'date' && (
        <p id="show-date-hint" className="mt-1 text-xs text-slate-500">
          Choose the show’s local date.
        </p>
      )}
    </div>
  );
  return (
    <Layout>
      <div
        ref={editorRef}
        className="w-full min-w-0 overflow-y-auto border-r px-4 pb-32 lg:basis-3/5"
      >
        <div className="mx-auto my-8 max-w-[690px]">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">Shows</h1>
              <p className="mt-1 text-sm text-slate-500">
                Every room. Every city. All in one place.
              </p>
            </div>
            <button
              className="min-h-[48px] rounded-xl bg-black px-4 text-sm font-semibold text-[#FBC18B]"
              onClick={() => open(null)}
            >
              + Add show
            </button>
          </div>
          <p className="mb-6 text-sm text-slate-600">
            Saves publish immediately. Add the Upcoming shows block from Links
            to display dates on the page.
          </p>
          {draft && (
            <form
              onSubmit={save}
              className="mb-8 min-w-0 space-y-5 rounded-2xl border bg-white p-4 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  {draft.id ? 'Edit show' : 'New show'}
                </h2>
                <button
                  type="button"
                  onClick={close}
                  className="min-h-[44px] px-3 underline"
                >
                  Cancel
                </button>
              </div>
              <fieldset disabled={saving} className="min-w-0 space-y-5">
                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                  {field('date', 'Show date', { type: 'date', required: true })}
                  {field('timezone', 'Venue timezone', {
                    required: true,
                    placeholder: 'America/Los_Angeles',
                    list: 'timezones',
                  })}
                </div>
                <datalist id="timezones">
                  {[
                    'America/Los_Angeles',
                    'America/Denver',
                    'America/Chicago',
                    'America/New_York',
                    'America/Phoenix',
                    'Europe/London',
                  ].map((zone) => (
                    <option key={zone} value={zone} />
                  ))}
                </datalist>
                {field('city', 'City / state', {
                  required: true,
                  maxLength: 120,
                  placeholder: 'Seattle, WA',
                })}
                {field('venue', 'Venue', {
                  required: true,
                  maxLength: 160,
                  placeholder: 'Venue name, TBA, or Ask a Punk',
                })}
                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    Ticket / entry status
                    <select
                      className={inputClass}
                      value={draft.ticketStatus}
                      onChange={(e) => {
                        set('ticketStatus', e.target.value);
                        if (e.target.value === 'dm-for-address')
                          set('venueUrl', '');
                      }}
                    >
                      {TICKET_STATES.map((status) => (
                        <option key={status} value={status}>
                          {
                            {
                              tickets: 'Tickets online',
                              'door-only': 'Door only',
                              'dm-for-address': 'DM for address',
                              'sold-out': 'Sold out',
                              free: 'Free',
                            }[status]
                          }
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Show status
                    <select
                      className={inputClass}
                      value={draft.eventStatus}
                      onChange={(e) => set('eventStatus', e.target.value)}
                    >
                      {EVENT_STATES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {field(
                  'ticketUrl',
                  draft.ticketStatus === 'dm-for-address'
                    ? 'DM link (Instagram or contact page)'
                    : 'Ticket link',
                  {
                    type: 'url',
                    required: ['tickets', 'dm-for-address'].includes(
                      draft.ticketStatus
                    ),
                    placeholder: 'https://…',
                  }
                )}
                {draft.ticketStatus !== 'dm-for-address' &&
                  field('venueUrl', 'Venue / maps link', {
                    type: 'url',
                    placeholder: 'https://…',
                  })}
                {field('price', 'Cover / sliding scale', {
                  maxLength: 200,
                  placeholder: '$12 advance / $15 door · NOTAFLOF',
                })}
                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                  {field('doorsTime', 'Doors (local time)', {
                    placeholder: '7:00 PM',
                    maxLength: 40,
                  })}
                  {field('musicTime', 'Music (local time)', {
                    placeholder: '7:30 PM',
                    maxLength: 40,
                  })}
                </div>
                <label className="block text-sm font-medium">
                  Ages
                  <select
                    className={inputClass}
                    value={draft.ageRestriction}
                    onChange={(e) => set('ageRestriction', e.target.value)}
                  >
                    <option value="">Not confirmed</option>
                    {['All Ages', '18+', '21+'].map((age) => (
                      <option key={age}>{age}</option>
                    ))}
                  </select>
                </label>
                <div>
                  <h3 className="text-sm font-semibold">
                    Other acts / full bill
                  </h3>
                  <p className="mb-2 text-xs text-slate-500">
                    Keep bill order; links are optional.
                  </p>
                  {draft.bill.map((act, index) => (
                    <div key={index} className="mb-3 rounded-xl border p-3">
                      <label className="block text-sm">
                        Act name
                        <input
                          aria-label={`Act ${index + 1} name`}
                          required
                          maxLength={160}
                          className={inputClass}
                          value={act.name}
                          onChange={(e) =>
                            set(
                              'bill',
                              draft.bill.map((item, i) =>
                                i === index
                                  ? { ...item, name: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                      </label>
                      <label className="mt-2 block text-sm">
                        Bandcamp / Instagram / website
                        <input
                          aria-label={`Act ${index + 1} link`}
                          type="url"
                          className={inputClass}
                          value={act.url || ''}
                          onChange={(e) =>
                            set(
                              'bill',
                              draft.bill.map((item, i) =>
                                i === index
                                  ? { ...item, url: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          set(
                            'bill',
                            draft.bill.filter((_, i) => i !== index)
                          )
                        }
                        className="min-h-[44px] text-sm text-red-700 underline"
                      >
                        Remove act
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={draft.bill.length >= 30}
                    className="min-h-[44px] rounded-lg border px-4 text-sm"
                    onClick={() =>
                      set('bill', [...draft.bill, { name: '', url: '' }])
                    }
                  >
                    + Add act
                  </button>
                </div>
                <label className="block text-sm font-medium">
                  Accessibility / masks / space notes
                  <textarea
                    className={inputClass}
                    rows={3}
                    placeholder={
                      'One note per line; only include confirmed details.\nStep-free entry\nMasks encouraged'
                    }
                    value={draft.accessNotes.join('\n')}
                    onChange={(e) =>
                      set('accessNotes', e.target.value.split('\n'))
                    }
                  />
                </label>
                <label className="block text-sm font-medium">
                  Additional details
                  <textarea
                    className={inputClass}
                    rows={3}
                    maxLength={4000}
                    value={draft.notes}
                    onChange={(e) => set('notes', e.target.value)}
                  />
                </label>
                <div>
                  <label className="block text-sm font-medium">
                    Show flyer
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="my-2 block w-full text-sm file:mr-3 file:min-h-[44px] file:rounded-lg file:border-0 file:px-4"
                      disabled={uploading}
                      onChange={async (event) => {
                        const file = event.target.files[0];
                        if (!file) return;
                        setUploading(true);
                        try {
                          set('flyerUrl', await readFlyer(file));
                        } catch (err) {
                          toast.error(err.message);
                        } finally {
                          setUploading(false);
                          event.target.value = '';
                        }
                      }}
                    />
                  </label>
                  <p className="text-xs text-slate-500">
                    PNG, JPEG or WebP. Images resize automatically for the web.
                  </p>
                  {uploading && <p role="status">Preparing flyer…</p>}
                  {!draft.flyerUrl?.startsWith('data:') &&
                    field('flyerUrl', 'Or paste a flyer URL', {
                      type: 'url',
                      placeholder: 'https://…',
                    })}
                  {draft.flyerUrl && (
                    <>
                      <img
                        src={draft.flyerUrl}
                        alt="Flyer preview"
                        className="mt-3 max-h-72 max-w-full object-contain"
                      />
                      <button
                        type="button"
                        className="min-h-[44px] text-sm underline"
                        onClick={() => set('flyerUrl', '')}
                      >
                        Remove flyer
                      </button>
                    </>
                  )}
                </div>
              </fieldset>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
              <button
                disabled={saving || uploading}
                className="min-h-[48px] w-full rounded-xl bg-black px-4 font-semibold text-[#FBC18B] disabled:opacity-50"
              >
                {saving ? 'Publishing…' : 'Save & publish'}
              </button>
            </form>
          )}
          <div className="mb-4 flex gap-2">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                onClick={() => setPast(value)}
                aria-pressed={past === value}
                className={`min-h-[44px] rounded-lg px-4 text-sm ${
                  past === value ? 'bg-black text-white' : 'border bg-white'
                }`}
              >
                {value ? 'Past shows' : 'Upcoming'}
              </button>
            ))}
          </div>
          {isLoading ? (
            <p>Loading shows…</p>
          ) : isError ? (
            <button
              className="min-h-[44px] underline"
              onClick={() => refetch()}
            >
              Couldn’t load shows. Retry
            </button>
          ) : shows.filter((show) => isPastShow(show) === past).length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-slate-500">
              {past
                ? 'No past shows yet.'
                : 'No upcoming shows. Add your first date above.'}
            </div>
          ) : (
            shows
              .filter((show) => isPastShow(show) === past)
              .map((show) => (
                <div
                  key={show.id}
                  className="mb-3 flex items-center gap-3 rounded-xl border bg-white p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-slate-500">
                      {show.date}
                    </p>
                    <h2 className="font-semibold">{show.city}</h2>
                    <p className="text-sm text-slate-600">{show.venue}</p>
                    {show.eventStatus !== 'scheduled' && (
                      <p className="text-xs uppercase text-red-700">
                        {show.eventStatus}
                      </p>
                    )}
                  </div>
                  <button
                    className="min-h-[44px] px-3 text-sm underline"
                    onClick={() => open(show)}
                  >
                    Edit
                  </button>
                  <button
                    disabled={saving}
                    className="min-h-[44px] text-sm text-red-700 underline"
                    onClick={async () => {
                      if (
                        !window.confirm(`Delete ${show.venue} on ${show.date}?`)
                      )
                        return;
                      setSaving(true);
                      try {
                        await axios.delete('/api/shows', {
                          data: { id: show.id },
                        });
                        await refresh();
                        if (draft?.id === show.id) {
                          setDraft(null);
                          setDirty(false);
                        }
                      } catch {
                        toast.error('Unable to delete show');
                      } finally {
                        setSaving(false);
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))
          )}
        </div>
      </div>
    </Layout>
  );
}
