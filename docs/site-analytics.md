# Homepage analytics

The private dashboard is at https://yuanyiyan.com/analytics (HTTP Basic, username
`owner`). Both endpoints return 404 until all production settings are present.
No analytics script is built for preview deployments or when the flag is off.

## Enable on the homepage Vercel project

1. Connect a private Upstash Redis database through Vercel Storage. Use an existing
   appropriate database or review the plan before creating one. The integration
   provides `KV_REST_API_URL` and `KV_REST_API_TOKEN`; standalone Upstash names
   `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` also work.
2. Generate two separate, random strings, e.g. run `openssl rand -hex 32` twice.
   Set them as **Sensitive** production environment variables
   `SITE_ANALYTICS_PASSWORD` and `SITE_ANALYTICS_HMAC`. Keep the password in
   your password manager. Never commit or paste these values in chat.
3. Set `SITE_ANALYTICS_ENABLED=1` for Production only and redeploy. Confirm that an
   unauthenticated visit to `/analytics` returns 401, then open it as `owner`.
   Load the public homepage (with normal tracking preferences for the smoke
   test) and confirm the dashboard count after refreshing and check the globe if the hosting provider supplied the country.
   No historical traffic is imported. To stop collection, remove the flag and
   redeploy; stored records expire automatically.

## Measurement and retention

- Counts browser page loads on Astro pages using the shared layout. Excludes
  previews, basic bot signatures, robots without JavaScript, DNT and GPC,
  static downloads, and in-page navigation. Does not set tracking cookies.
- Uses a daily keyed digest of the hosting provider's client address to count
  distinct IPs per Beijing day, not distinct people. VPN and proxy users may
  appear at the exit node; the dashboard does not try to identify VPNs. The digest
  expires after one full day beyond the recorded date. Per-IP traffic beyond 600
  page loads per Beijing day is not counted. No raw IPs, URL paths, referrers,
  query strings, or subnets are stored by this dashboard.
- Keeps daily counts and country/region totals for 90 full days after their
  date. Map points are representative labels from [Natural Earth 1:110m v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2),
  not visitor coordinates. No event-level history is stored. To remove analytics
  records before expiry, delete only database keys starting with
  `homepage:stats:v1:`.
- Owner authentication protects both the friendly URL and underlying handler.
  Responses are neither cached nor indexed. Log in on a personal browser
  over HTTPS; close the browser session when using a shared device.

## Verification

Run `node --test test/site-analytics.test.mjs` and `npm run build`.
