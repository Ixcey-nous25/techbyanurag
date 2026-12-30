# Anurag Network

Dark-themed cybersecurity portfolio and hub built with Astro + Tailwind CSS.

## Structure

- `/` — main orchestrator site: hero, background timeline, victories, technical focus
- `/labs` — standalone module for 3D interactive vulnerability breakdowns (subdomain-ready: labs.anuragnetwork.com)
- `/notes` — structured CMS-style study notes built on Astro content collections (subdomain-ready: notes.anuragnetwork.com)
- `/architecture` — system flows: module map, delivery pipeline, analytics posture

## Configuration

All deployment origins, module mappings, and analytics settings live in
`src/config/site.ts`. To point labs or notes at their own subdomains, update
`modules` there and adjust DNS — no page code changes needed.

## Writing notes

Add a markdown file to `src/content/notes/` with frontmatter: `title`,
`description`, `tags`, `difficulty` (beginner/intermediate/advanced), and `pubDate`.
It appears on the notes index and gets its own page automatically.

## Commands

- `npm run dev` — local development
- `npm run build` — production build to `dist/`
