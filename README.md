# Anurag Network

Dark-themed cybersecurity portfolio and hub built with Astro + Tailwind CSS.

## Structure

- `/` — main orchestrator site: hero, background timeline, victories, technical focus
- 3D vulnerability graph — maintained independently in [3D-techbyanurag](https://github.com/Ixcey-nous25/3D-techbyanurag) and deployed at [visualize.techbyanurag.me](https://visualize.techbyanurag.me)
- Notes — hosted independently at [notes.techbyanurag.me](https://notes.techbyanurag.me) from the `Ixcey-nous25/notes-techbyanurag` repository
- `/architecture` — system flows: module map, delivery pipeline, analytics posture

## Configuration

Deployment origins and module mappings live in `src/config/site.ts`. The
standalone notes site, Worker, and database migrations are maintained in the
separate `notes-techbyanurag` repository.

## Commands

- `npm run dev` — local development
- `npm run build` — production build to `dist/`
