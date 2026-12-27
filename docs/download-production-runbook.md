# App access before and after launch

## Before a listing or an invitation is public

Leave all four public download settings empty. An empty build serves a
working beta request page with a visible email address. Strict production
smoke must still fail. The five-state test builds in a temporary directory
and never opens a store. Its render fixtures are not evidence of store access.

## When the owner supplies a verified link

Use the canonical URL from the app’s release console. Verify the app name,
seller, age restrictions, target countries, invite capacity and installation
on the target device before configuring any host. These public identifiers
are from the app repository and do not establish availability.

- The iPhone App Store ID is `6752233901`. The similarly named listing
  ending in `6759487696` belongs to a different app.
- The Android package is `us.onecommit.app`.
- A TestFlight link must be a working public invitation and accept a new
  tester. Verify the invite in App Store Connect and on a fresh device.
- A separate deep link needs verified ownership and an exact entry in
  `scripts/download-url-rules.mjs`. Its redirects must reach a supported store.
  A shared link-provider domain cannot establish ownership.

After approval, set `NEXT_PUBLIC_IOS_DOWNLOAD_URL` and/or
`NEXT_PUBLIC_ANDROID_DOWNLOAD_URL` for supported platforms. Set
`NEXT_PUBLIC_APP_DOWNLOAD_URL` only when the primary destination should
override them. Optional `NEXT_PUBLIC_APP_STORE_ID` turns on a smart banner
and requires a matching App Store URL. Public settings are baked into the
site during build. Rebuild after any approved change.

## Check the candidate

```bash
node scripts/check-env.mjs --env-file=.env.example
# Only for a verified release configuration
node scripts/check-env.mjs --env-file=.env.local
pnpm lint
pnpm typecheck
pnpm build
pnpm test:download-states
pnpm start --hostname 127.0.0.1 --port 3010
```

Use a separate shell for the local smoke.

```bash
node scripts/smoke-production.mjs --base=http://127.0.0.1:3010 --canonical-origin=https://www.onecommit.us --skip-apex
```

A missing link blocks strict smoke. For a local beta-only layout check,
`--skip-download` skips the link gate. Public production disallows this flag.

## After an approved deployment

Run `pnpm smoke:production`. This checks the apex redirect, home, download,
pricing, about, support, parents, coaches, schools, athletic programs, account
deletion, both policies, sitemap, robots, marketing metadata, media and the
legacy waitlist redirect. Then compare the policy text with the copy inside
the app.

The home, download and about actions must agree. Each rendered store link
must lead through validated redirects to a branded HTML page. Expired or
full TestFlight invitations, unreachable listings and unrelated destinations
block release. A provider challenge, translated title or new markup can also
block smoke. Inspect the real response and verify actual installation before
changing the check. Never substitute an unverified link to clear a gate.
