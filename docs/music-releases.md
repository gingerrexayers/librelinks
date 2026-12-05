# Native music releases

## Architecture and scope

Releases use the existing Next.js 16 App Router, Pages API handlers, Prisma/MongoDB connection, Better Auth email/password sessions, and owner/editor site access. No application, database, identity provider, environment variable, or dependency was added. Image validation uses Sharp already installed by Next.js. The editor follows Shows' React Query/Axios and database-backed image patterns. Public pages reuse the NLTA wordmark, profile theme palette, Coertschriftromaans/Inter/monospace typography, and band-photo footer.

- `/music`: published releases ordered by release date descending, then creation time; the featured release is promoted above the grid.
- `/listen/[slug]`: published releases only, rendered dynamically so publication changes take effect immediately.
- `/admin/releases`: authenticated release management and analytics.
- `/admin/releases/preview/[id]`: server-authorized owner/editor preview of saved content, with no analytics and no indexing.
- `/api/releases`: owner/editor CRUD; existing same-origin JSON checks protect mutations.
- `/api/releases/[id]/artwork`: database-backed uploaded artwork; draft assets require authorization. Responses are not cached so unpublishing takes effect immediately.
- `/api/analytics/releases`: authenticated aggregate reports (GET), same-origin public ingestion (POST).
- `/sitemap.xml`: homepage, music index, and canonical published release URLs; drafts and slug aliases are excluded.

Platform links are embedded Prisma composite records within each MongoDB Release document, with stable link IDs and explicit order/enabled fields. This makes edits atomic without another collection. ReleaseSlug reserves canonical and historical slugs; confirmed renames redirect previous URLs while retaining incoming UTM parameters. Deleted slugs remain reserved to prevent someone else's release taking over an old shared URL. The release and its analytics are deleted together in a transaction. As with existing Prisma/MongoDB operations, the database must support transactions (Atlas or a replica set).

## Additive database setup (before release testing)

Use the existing `DATABASE_URL` and generate the Prisma client:

```sh
corepack yarn prisma generate
node scripts/sync-release-indexes.cjs
```

The migration creates only the Release, ReleaseSlug, and ReleaseEvent collections/indexes. It is idempotent, never drops collections or indexes, never rewrites existing site records, and seeds no releases or drafts. Do not add `--accept-data-loss` or `--force-reset`. MongoDB does not use Prisma SQL migration files. A standard reviewed `prisma db push` can also sync the schema, but the dedicated script limits changes to this feature.

No database migration has been applied in this workspace: `DATABASE_URL` is not configured. No release records, including Eremophobia, have been created. No release metadata, artwork or DSP links are supplied automatically.

## Managing releases

Create a release and supply its verified title, slug, type, square artwork, and platforms. Release date, description and internal UPC are optional. Save as draft, then open the saved preview. Publishing requires artwork and at least one enabled platform. Drafts may be incomplete except for title, slug, type and valid configured link URLs. Uploaded PNG/JPEG/WebP files are decoded, checked for square dimensions and resized to at most 1600px in the browser; the server independently checks content, format, dimensions and pixel limits. External artwork URLs are scheme-validated; use a stable publicly accessible square image URL or upload for database-backed persistence. The server never fetches an arbitrary supplied artwork URL.

Use the publication selector to publish or save a draft. Use Unpublish to withdraw the page. Duplicate opens an unsaved copy with a blank slug and draft status; it creates nothing until saved. Deletion requires confirmation. Published slug changes require confirmation in both UI and API and preserve old URLs. An unpublish through the form also requires confirmation. Only one featured release is selected during a normal save; featuring a draft clears the previous feature, and the draft stays hidden until published.

Copy URL gives the canonical production URL. In Links → Add link, paste `https://nothinglessthanangels.band/music` or a copied release URL to add it to the existing homepage; link management is otherwise unchanged. The footer's Upcoming shows link targets the existing shows block.

## Analytics

Reports offer 7, 30, 90 calendar days (including today) and all time, using UTC day boundaries. They show view and outbound click totals, clicks/views CTR, platform click share, daily totals including zero days, referring domains and UTM source/medium/campaign/content. Referrer and campaign tables show the top 100 groups. Custom platforms are reported under their saved custom name. Editing or removing a platform does not erase historical event labels.

A page view and each outbound click carry the incoming page's attribution. `sendBeacon` with a JSON Blob is attempted first, then a `fetch` with `keepalive`; link navigation is never awaited or redirected through an analytics endpoint. Links work without JavaScript. Admin previews and signed-in site administrators are excluded. Events contain no visitor identifier, raw IP, browser fingerprint, full referrer URL, or user agent. UTM strings are bounded and control characters removed; avoid putting personal data into campaign parameters.

Ingestion accepts same-origin JSON only, validates that releases are published and clicked links enabled, and limits a short-lived keyed hash of the request IP to 60 requests/minute/process. The hash stays only in bounded process memory and is never stored with events. This is a best-effort abuse limit on serverless instances, consistent with the existing in-memory rate-limiting approach; distributed limiting would require shared infrastructure. Counts are approximate events, may include repeat visits/clicks or bots, and can be reduced by blockers. CTR can exceed 100%. None of these counts represent confirmed streams, purchases or unique listeners.

## Validation and review

Automated tests cover release validation, unsafe URLs, upload decoding, metadata projections, draft visibility, server authorization, CRUD/publication/rename workflow with in-memory database substitutes, campaign attribution, analytics ingestion and rate limiting, and non-blocking beacon fallback. They create no database records. Existing homepage/shows/auth tests remain in the suite.

Run:

```sh
corepack yarn test
corepack yarn lint
corepack yarn prisma validate
corepack yarn tsc --project jsconfig.json --noEmit --allowJs --checkJs false --jsx preserve --skipLibCheck
corepack yarn build
```

The repository is JavaScript, with no dedicated strict typecheck configuration. The `tsc` command checks the existing JS/JSX project without enabling new checkJs diagnostics. The existing root profile prerenders from MongoDB, so a complete production build requires a working database and Better Auth secret.

Before deployment review, in a configured test environment, verify:

1. Sign in as each existing administrator using email/password. Confirm an outsider and signed-out browser cannot read admin release data or previews, mutate releases, or fetch draft uploads.
2. Create a test release with approved fixture artwork/links, save draft, preview, publish, edit, rename, unpublish, republish, duplicate and delete. Confirm old URLs redirect only while the release is published, and drafts are absent from `/music` and the sitemap.
3. Check layouts at 320, 375, 390, 768 and 1280px, keyboard focus, long titles/platform names/CTAs, and absence of horizontal overflow. Inspect the homepage shows anchor and all existing admin tabs after the nav addition.
4. Check real DSP destinations from Instagram's browser and mobile Safari. Confirm navigation still succeeds with analytics blocked. Open campaign links and compare views, platform clicks and campaign reports.
5. Inspect page HTML using messaging-crawler user agents for title, description, artwork, canonical and Twitter card. Test actual Instagram/iMessage/Discord unfurls; those services may cache old previews. External artwork hosts must permit public crawler access.
6. Restart the app or use a reviewed staging deployment and confirm releases, uploaded artwork and analytics persist in the same MongoDB database. No production deployment has been performed.

Local checks: Prisma schema validation and client generation passed. All 37 automated tests passed; lint passed with four pre-existing warnings; the JS/JSX project check passed. The default Turbopack build was blocked by the sandbox denying a port bind for its CSS worker. The webpack production build compiled successfully, then could not complete page-data/prerender steps without the existing database/auth environment. Full browser workflows, real DSP navigation, messaging unfurls and persistence across deployments remain unverified.
