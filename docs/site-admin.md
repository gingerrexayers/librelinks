# NLTA shows and team access

## Connect the environment

1. Keep the existing MongoDB `DATABASE_URL`, Google credentials, and `BETTER_AUTH_SECRET`. Set `BETTER_AUTH_URL` to the site's canonical public origin. Existing owner access is identified by the account that owns the `nothinglessthanangels` profile; no email change is required.
2. Run `corepack yarn prisma generate` and `corepack yarn prisma db push` against the intended database to sync the optional user/block fields and Show collection indexes. MongoDB uses `db push`, not Prisma migrations. Review the target database before running this command. The changes do not seed shows or create team accounts.
3. Create a Resend account and verify `updates.nothinglessthanangels.band` using the DNS records Resend supplies. Create an API key permitted to send mail. Add `RESEND_API_KEY` and `EMAIL_FROM="Nothing Less Than Angels <contact@updates.nothinglessthanangels.band>"` to the deployment environment and redeploy. Set `EMAIL_REPLY_TO=contact@nothinglessthanangels.band` to route replies to the band inbox (this is also the default when omitted). The From address must use the verified sending subdomain. No mailing-list collection or campaigns are included yet.

## Test passwords and invite Rowan

1. Sign in through the existing Google account. In **Settings → Your sign-in**, set a password (12–128 characters). This works without Resend when the Google session is fresh; sign out and back in through Google if the session is too old.
2. Keep Google enabled and test email/password login in a private window.
3. In **Team**, enter Rowan's name and their email address, then invite. They receive a one-hour password setup link. Resend the setup email from the member row if necessary. The contact address supplied for email delivery is not assumed to be Rowan's address.
4. Test the setup link, password login, and forgot-password flow with a real mailbox. Revoking access invalidates sessions and blocks content APIs immediately. Unused old reset links cannot restore a revoked member's site role.

Owners alone can invite/revoke editors or delete the site account. Editors manage the NLTA profile, links, modules, styling, shows, and analytics. Password settings always modify the signed-in person's own account. Public registration and new Google account creation are disabled.

## Test shows

1. In **Links**, add the **Upcoming shows block**. It starts below existing links. Drag its handle to reorder it, and use Hide/Show to control visibility. Hiding it also hides the public archive and flyer endpoint; show records are retained.
2. In **Shows**, add an event. Only date, city, venue, and entry status are required; use TBA for an unannounced venue. Online tickets and DM-for-address require a destination link. The latter accepts an Instagram/contact-page URL or a `mailto:` link, and discards the public venue/maps URL.
3. Add optional bill links, pricing, times, ages, access notes, and flyer. Uploads accept JPEG/PNG/WebP and resize to at most 1600px; the image is stored in MongoDB. Public listings return a versioned flyer URL rather than embedding the image. Flyers load on expansion and open in an accessible dialog.
4. Save to publish. Check the live page and the admin preview. Regular links and the whole shows module share ordering; individual shows stay chronological.
5. A show moves to `/shows/past` at 4AM the following morning in its own IANA timezone. Dates are calendar dates and door/music times are optional display strings. Daylight-saving transitions do not change the 4AM rule. Open pages refresh within a minute of the cutoff.

## Module extension format

`Link.blockType` is nullable: null/missing means a normal legacy link. Modules use the same `order` and `archived` fields, plus `blockConfig` JSON containing a schema `version`. The registry in `lib/blocks.js` supplies a display title, editor route, and config version; `components/blocks/profile-block.jsx` maps each type to its public renderer. New types should add server-side config validation when they introduce editable configuration. Unknown public types render nothing. Social links continue to display separately.

## Checks

- `corepack yarn test`
- `corepack yarn lint`
- `npx prisma validate` (requires a syntactically valid `DATABASE_URL`)
- `corepack yarn build` (the existing public profile prerenders from MongoDB, so a working database is required)

End-to-end credential delivery and database writes must be verified against a configured environment. No credentials, emails, or test events are created by the automated tests.

## Package manager

Use Yarn Classic 1.22.22, pinned by `packageManager` in `package.json`. Run `corepack yarn install --frozen-lockfile` for repeatable installs and `corepack yarn add <package>` when changing dependencies. Commit `yarn.lock`; do not generate npm or pnpm lockfiles. Vercel uses Corepack for the install and build commands in `vercel.json`.
