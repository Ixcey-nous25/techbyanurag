# Anurag Network

Dark-themed cybersecurity portfolio and hub built with Astro + Tailwind CSS.

## Structure

- `/` — main orchestrator site: hero, background timeline, victories, technical focus
- `/labs` — standalone module for 3D interactive vulnerability breakdowns (subdomain-ready: labs.techbyanurag.me)
- `/notes` — structured CMS-style study notes built on Astro content collections (subdomain-ready: notes.techbyanurag.me)
- `/architecture` — system flows: module map, delivery pipeline, analytics posture

## Configuration

All deployment origins, module mappings, and analytics settings live in
`src/config/site.ts`. To point labs or notes at their own subdomains, update
`modules` there and adjust DNS — no page code changes needed.

## Writing notes

Add a markdown file to `src/content/notes/` with frontmatter: `title`,
`description`, `tags`, `difficulty` (beginner/intermediate/advanced), and `pubDate`.
It appears on the notes index and gets its own page automatically.

The browser-based Note Creator on `/notes` submits to the Cloudflare Worker in
`workers/note-submitter/`. It creates a branch and pull request; it never commits
directly to the publishing branch. A maintainer must review and merge the PR,
then the static-site deployment must rebuild. The Markdown rendering pipeline
uses `rehype-sanitize` before rendering content.

### Enable Note Creator submissions

1. Deploy the site with Node.js 22.23.4 or newer. Set these **public** build
   variables in the site host (or in an untracked local `.env` file):
   `PUBLIC_NOTE_SUBMIT_URL` (the deployed Worker URL) and
   `PUBLIC_TURNSTILE_SITE_KEY`. These values are intentionally public; never put
   the GitHub App key or Turnstile secret in an Astro `PUBLIC_` variable.
2. Create a Cloudflare Turnstile widget for `techbyanurag.me`. Keep its secret
   key only in the Worker secret store.
3. Create a GitHub App and install it on this repository only. Grant it
   **Contents: read/write** and **Pull requests: read/write**. Set its App ID,
   installation ID, owner, repository, and base branch in
   `workers/note-submitter/wrangler.toml`.
4. The Worker imports a PKCS#8 RSA private key. If the downloaded GitHub App
   key is PKCS#1, convert it locally:

   ```sh
   openssl pkcs8 -topk8 -nocrypt -in app-private-key.pem -outform PEM -out app-private-key-pkcs8.pem
   ```

   Store the resulting key and Turnstile secret as Worker secrets; do not commit
   either file:

   ```sh
   npx wrangler secret put GITHUB_PRIVATE_KEY --config workers/note-submitter/wrangler.toml
   npx wrangler secret put TURNSTILE_SECRET_KEY --config workers/note-submitter/wrangler.toml
   ```

5. Choose a `namespace_id` unique to your Cloudflare account in
   `workers/note-submitter/wrangler.toml`; the configured Worker rate limit is
   five submissions per minute per client IP and is approximate per Cloudflare
   location. Turnstile is also verified server-side.
6. Deploy with:

   ```sh
   npx wrangler deploy --config workers/note-submitter/wrangler.toml
   ```

   Set `PUBLIC_NOTE_SUBMIT_URL` to the resulting Worker root URL (for example,
   `https://note-submitter.<account>.workers.dev/`) and
   `PUBLIC_TURNSTILE_SITE_KEY` to the widget's site key in the site build
   environment, then rebuild and deploy the site. The Worker accepts `POST /`
   and does not use a `/submit` path. Configure branch protection so the base
   branch requires maintainer review. The Worker only opens PRs; it does not
   merge them.

## Commands

- `npm run dev` — local development
- `npm run build` — production build to `dist/`
