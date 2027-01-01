# Anurag Network

Dark-themed cybersecurity portfolio and hub built with Astro + Tailwind CSS.

## Structure

- `/` — main orchestrator site: hero, background timeline, victories, technical focus
- 3D vulnerability graph — maintained independently in [3D-techbyanurag](https://github.com/Ixcey-nous25/3D-techbyanurag) and deployed at [visualize.techbyanurag.me](https://visualize.techbyanurag.me)
- Notes — hosted independently at [notes.techbyanurag.me](https://notes.techbyanurag.me) from the `Ixcey-nous25/notes-techbyanurag` repository
- `/architecture` — system flows: module map, delivery pipeline, analytics posture

## Configuration

Deployment origins and module mappings live in `src/config/site.ts`. The
standalone notes site and its Workers and migrations are maintained in the
separate `notes-techbyanurag` repository; contact intake has its own Worker and
migration in this repository.

The shared portal search reads published note metadata from the Ask My Notes
Worker's CORS-restricted GET response. Set `PUBLIC_ASK_NOTES_URL` to that
Worker's HTTPS endpoint in each app repository's Actions variables.

Never place service-role or Turnstile secret values in GitHub build variables or
client-side configuration.

## Commands

- `npm run dev` — local development
- `npm run build` — production build to `dist/`
