'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import toast from 'react-hot-toast';
import Link from 'next/link';
import Layout from '@/components/layout/Layout';
import { PLATFORMS, RELEASE_TYPES } from '@/lib/releases';
import { siteConfig } from '@/config/site';
import ReleaseStats from './release-stats';
const blank = () => ({
  title: '',
  slug: '',
  type: '',
  artwork: '',
  description: '',
  releaseDate: '',
  upc: '',
  status: 'draft',
  featured: false,
  platformLinks: [],
});
const inputClass =
  'mt-1 block min-h-[48px] w-full min-w-0 max-w-full rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900';
const buttonClass =
  'min-h-[44px] rounded-lg border px-3 py-2 text-sm disabled:opacity-50';
async function readArtwork(file) {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw new Error('Choose a PNG, JPEG or WebP under 20 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width !== bitmap.height || bitmap.width < 64)
      throw new Error('Choose square artwork, at least 64 × 64 pixels.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(1600, bitmap.width);
    const context = canvas.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.86);
    if (data.length > 2500000)
      throw new Error('Image too large. Choose a smaller image.');
    return data;
  } finally {
    bitmap.close();
  }
}
export default function ReleasesAdmin() {
  const [draft, setDraft] = useState(null),
    [original, setOriginal] = useState(null);
  const [dirty, setDirty] = useState(false),
    [saving, setSaving] = useState(false),
    [uploading, setUploading] = useState(false);
  const [error, setError] = useState(''),
    [stats, setStats] = useState(null);
  const client = useQueryClient();
  const {
    data: releases = [],
    isLoading,
    isError,
    refetch,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ['admin-releases'],
    queryFn: async () => (await axios.get('/api/releases')).data,
  });
  useEffect(() => {
    const warn = (event) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const set = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };
  const open = (release, duplicate = false) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    const next = release
      ? {
          ...release,
          platformLinks: release.platformLinks.map((link) => ({ ...link })),
        }
      : blank();
    if (duplicate) {
      delete next.id;
      next.title += ' (copy)';
      next.slug = '';
      next.status = 'draft';
      next.featured = false;
    }
    setDraft(next);
    setOriginal(duplicate ? null : release);
    setDirty(false);
    setError('');
  };
  const refresh = () =>
    client.invalidateQueries({ queryKey: ['admin-releases'] });
  const save = async (event) => {
    event.preventDefault();
    if (
      original?.status === 'published' &&
      draft.status === 'draft' &&
      !window.confirm(
        'Unpublish this release? Its public page will become unavailable.'
      )
    )
      return;
    let confirmSlugChange = false;
    if (original?.status === 'published' && original.slug !== draft.slug) {
      confirmSlugChange = window.confirm(
        'Change this published URL? Existing shared links will redirect to the new URL.'
      );
      if (!confirmSlugChange) return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await axios[draft.id ? 'put' : 'post']('/api/releases', {
        ...draft,
        confirmSlugChange,
      });
      setDraft(response.data);
      setOriginal(response.data);
      setDirty(false);
      await refresh();
      toast.success(
        draft.status === 'published' ? 'Release published' : 'Draft saved'
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Unable to save. Your edits are still here.'
      );
    } finally {
      setSaving(false);
    }
  };
  const changeStatus = async (release) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    if (
      !window.confirm(
        `Unpublish ${release.title}? Its public page will become unavailable.`
      )
    )
      return;
    setSaving(true);
    try {
      await axios.put('/api/releases', { ...release, status: 'draft' });
      setDraft(null);
      setDirty(false);
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Unable to unpublish');
    } finally {
      setSaving(false);
    }
  };
  const remove = async (release) => {
    if (
      !window.confirm(
        `Permanently delete ${release.title} and its analytics? This cannot be undone.`
      )
    )
      return;
    setSaving(true);
    try {
      await axios.delete('/api/releases', { data: { id: release.id } });
      if (draft?.id === release.id) {
        setDraft(null);
        setDirty(false);
      }
      if (stats?.id === release.id) setStats(null);
      await refresh();
    } catch {
      toast.error('Unable to delete release');
    } finally {
      setSaving(false);
    }
  };
  const updateLink = (index, key, value) =>
    set(
      'platformLinks',
      draft.platformLinks.map((link, i) =>
        i === index ? { ...link, [key]: value } : link
      )
    );
  const move = (index, offset) => {
    const links = [...draft.platformLinks];
    [links[index], links[index + offset]] = [
      links[index + offset],
      links[index],
    ];
    set('platformLinks', links);
  };
  const field = (key, label, props = {}) => (
    <label key={key} className="block min-w-0 text-sm font-medium">
      {label}
      <input
        {...props}
        className={`${inputClass} ${
          props.type === 'date' ? 'show-date-input' : ''
        }`}
        value={draft[key] || ''}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  return (
    <Layout
      previewSrc={
        draft?.id
          ? `/admin/releases/preview/${draft.id}?v=${encodeURIComponent(
              original?.updatedAt || ''
            )}`
          : `/music?v=${dataUpdatedAt}`
      }
      previewTitle={
        draft?.id
          ? `${draft.title} saved release preview`
          : 'Music releases preview'
      }
    >
      <div className="w-full min-w-0 overflow-y-auto border-r px-4 pb-32 lg:basis-3/5">
        <div className="mx-auto my-8 max-w-[690px]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Releases</h1>
            <button
              className={buttonClass}
              disabled={saving}
              onClick={() => open(null)}
            >
              + Add release
            </button>
          </div>
          <p className="mb-6 text-sm text-slate-600">
            Add{' '}
            <Link className="underline" href="/music">
              {siteConfig.url}/music
            </Link>{' '}
            or any release’s copied URL using Links → Add link to feature it on
            the homepage.
          </p>
          {draft && (
            <form
              onSubmit={save}
              className="mb-8 min-w-0 space-y-5 rounded-2xl border bg-white p-4 sm:p-6"
            >
              <div className="flex justify-between gap-3">
                <h2 className="text-xl font-bold">
                  {draft.id ? 'Edit release' : 'New release'}
                </h2>
                <button
                  type="button"
                  className={buttonClass}
                  disabled={saving}
                  onClick={() => {
                    if (!dirty || window.confirm('Discard unsaved changes?')) {
                      setDraft(null);
                      setDirty(false);
                    }
                  }}
                >
                  Close
                </button>
              </div>
              <fieldset
                disabled={saving || uploading}
                className="min-w-0 space-y-5"
              >
                {field('title', 'Release title', {
                  required: true,
                  maxLength: 180,
                })}
                {field('slug', 'URL slug', {
                  required: true,
                  maxLength: 100,
                  pattern: '[a-z0-9]+(-[a-z0-9]+)*',
                  placeholder: 'release-title',
                })}
                {original?.status === 'published' && (
                  <p className="text-sm text-amber-800">
                    Changing a published slug changes the canonical URL. Old
                    URLs remain reserved and redirect.
                  </p>
                )}
                <label className="block text-sm font-medium">
                  Release type
                  <select
                    required
                    className={inputClass}
                    value={draft.type}
                    onChange={(e) => set('type', e.target.value)}
                  >
                    <option value="">Choose type</option>
                    {RELEASE_TYPES.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </label>
                {field('releaseDate', 'Release date (optional)', {
                  type: 'date',
                })}
                <label className="block text-sm font-medium">
                  Short description (plain text)
                  <textarea
                    className={inputClass}
                    rows={3}
                    maxLength={2000}
                    value={draft.description}
                    onChange={(e) => set('description', e.target.value)}
                  />
                </label>
                {field('upc', 'UPC (internal, optional)', { maxLength: 50 })}
                <label className="block text-sm font-medium">
                  Square release artwork
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="my-2 block w-full max-w-full text-sm"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      setError('');
                      try {
                        set('artwork', await readArtwork(file));
                      } catch (err) {
                        setError(err.message);
                      } finally {
                        setUploading(false);
                        event.target.value = '';
                      }
                    }}
                  />
                </label>
                <p className="text-xs text-slate-600">
                  PNG, JPEG or WebP. Uploads resize automatically and are stored
                  with the release. External image URLs must point to square
                  artwork.
                </p>
                {!draft.artwork.startsWith('data:') &&
                  field('artwork', 'Or artwork URL', {
                    type: 'url',
                    maxLength: 2000,
                  })}
                {draft.artwork && (
                  <div>
                    <img
                      src={draft.artwork}
                      alt="Artwork preview"
                      className="h-40 w-40 max-w-full object-cover"
                    />
                    <button
                      type="button"
                      className={buttonClass}
                      onClick={() => set('artwork', '')}
                    >
                      Remove artwork
                    </button>
                  </div>
                )}
                <div className="space-y-3">
                  <h3 className="font-semibold">
                    Streaming & purchasing links
                  </h3>
                  {draft.platformLinks.map((link, index) => (
                    <fieldset
                      key={link.id}
                      className="min-w-0 space-y-3 rounded-xl border p-3"
                    >
                      <legend className="px-1 text-sm">
                        Platform {index + 1}
                      </legend>
                      <label className="block text-sm">
                        Platform
                        <select
                          className={inputClass}
                          value={link.platform}
                          onChange={(e) =>
                            updateLink(index, 'platform', e.target.value)
                          }
                        >
                          {Object.entries(PLATFORMS).map(([key, name]) => (
                            <option key={key} value={key}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                      {link.platform === 'custom' && (
                        <label className="block text-sm">
                          Custom platform name
                          <input
                            required
                            className={inputClass}
                            maxLength={100}
                            value={link.customPlatformName}
                            onChange={(e) =>
                              updateLink(
                                index,
                                'customPlatformName',
                                e.target.value
                              )
                            }
                          />
                        </label>
                      )}
                      <label className="block text-sm">
                        Destination URL
                        <input
                          required
                          type="url"
                          className={inputClass}
                          maxLength={2000}
                          value={link.url}
                          onChange={(e) =>
                            updateLink(index, 'url', e.target.value)
                          }
                        />
                      </label>
                      <label className="block text-sm">
                        CTA (optional)
                        <input
                          className={inputClass}
                          maxLength={60}
                          placeholder={
                            link.platform === 'bandcamp'
                              ? 'Buy / Listen'
                              : 'Listen'
                          }
                          value={link.ctaLabel}
                          onChange={(e) =>
                            updateLink(index, 'ctaLabel', e.target.value)
                          }
                        />
                      </label>
                      <label className="flex min-h-[44px] items-center gap-2">
                        <input
                          type="checkbox"
                          checked={link.enabled}
                          onChange={(e) =>
                            updateLink(index, 'enabled', e.target.checked)
                          }
                        />
                        Enabled
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={buttonClass}
                          disabled={index === 0}
                          aria-label={`Move platform ${index + 1} up`}
                          onClick={() => move(index, -1)}
                        >
                          ↑ Up
                        </button>
                        <button
                          type="button"
                          className={buttonClass}
                          disabled={index === draft.platformLinks.length - 1}
                          aria-label={`Move platform ${index + 1} down`}
                          onClick={() => move(index, 1)}
                        >
                          ↓ Down
                        </button>
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() =>
                            set(
                              'platformLinks',
                              draft.platformLinks.filter((_, i) => i !== index)
                            )
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    disabled={draft.platformLinks.length >= 30}
                    className={buttonClass}
                    onClick={() =>
                      set('platformLinks', [
                        ...draft.platformLinks,
                        {
                          id: crypto.randomUUID(),
                          platform: 'spotify',
                          customPlatformName: '',
                          url: '',
                          ctaLabel: '',
                          enabled: true,
                        },
                      ])
                    }
                  >
                    + Add platform
                  </button>
                </div>
                <label className="flex min-h-[44px] items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.featured}
                    onChange={(e) => set('featured', e.target.checked)}
                  />
                  Featured release (replaces the current feature)
                </label>
                <label className="block text-sm font-medium">
                  Publication
                  <select
                    className={inputClass}
                    value={draft.status}
                    onChange={(e) => set('status', e.target.value)}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </label>
              </fieldset>
              {uploading && <p role="status">Preparing artwork…</p>}
              {error && (
                <p role="alert" className="text-red-700">
                  {error}
                </p>
              )}
              <button
                disabled={saving || uploading}
                className="min-h-[48px] w-full rounded-xl bg-black px-4 font-semibold text-[#FBC18B] disabled:opacity-50"
              >
                {saving
                  ? 'Saving…'
                  : draft.status === 'published'
                  ? 'Save & publish'
                  : 'Save draft'}
              </button>
              {draft.id && (
                <a
                  href={`/admin/releases/preview/${draft.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block py-3 text-center underline"
                >
                  Preview saved release{dirty ? ' (save edits first)' : ''} ↗
                </a>
              )}
            </form>
          )}
          {stats && (
            <ReleaseStats release={stats} onClose={() => setStats(null)} />
          )}
          {isLoading ? (
            <p>Loading releases…</p>
          ) : isError ? (
            <button onClick={() => refetch()} className={buttonClass}>
              Couldn’t load releases. Retry
            </button>
          ) : !releases.length ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-slate-600">
              No releases yet. Add a release to get started.
            </p>
          ) : (
            releases.map((release) => (
              <article
                key={release.id}
                className="mb-4 min-w-0 rounded-xl border bg-white p-4"
              >
                <h2 className="break-words text-lg font-semibold">
                  {release.title}
                </h2>
                <p className="mb-3 text-sm text-slate-600">
                  {release.type} · {release.status}
                  {release.featured ? ' · Featured' : ''}
                  {release.releaseDate ? ` · ${release.releaseDate}` : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={saving}
                    className={buttonClass}
                    onClick={() => open(release)}
                  >
                    Edit
                  </button>
                  <button
                    disabled={saving}
                    className={buttonClass}
                    onClick={() => open(release, true)}
                  >
                    Duplicate
                  </button>
                  <a
                    className={buttonClass}
                    href={`/admin/releases/preview/${release.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Preview ↗
                  </a>
                  <button
                    className={buttonClass}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          `${siteConfig.url}/listen/${release.slug}`
                        );
                        toast.success(
                          release.status === 'draft'
                            ? 'URL copied (draft is not public)'
                            : 'URL copied'
                        );
                      } catch {
                        toast.error('Clipboard unavailable');
                      }
                    }}
                  >
                    Copy URL
                  </button>
                  <button
                    className={buttonClass}
                    onClick={() => setStats(release)}
                  >
                    Analytics
                  </button>
                  {release.status === 'published' && (
                    <button
                      disabled={saving}
                      className={buttonClass}
                      onClick={() => changeStatus(release)}
                    >
                      Unpublish
                    </button>
                  )}
                  <button
                    disabled={saving}
                    className={`${buttonClass} text-red-700`}
                    onClick={() => remove(release)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
