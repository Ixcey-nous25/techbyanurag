# Project memory

## Product intent & audience

- Anurag Network: personal cybersecurity portfolio + hub ("modular orchestrator") for a security researcher.
- Showcases: professional background, confirmed vulnerability findings ("victories"), technical focus areas.
- Intended audiences: recruiters, security community, peers; long-term goal is scaling into a professional studio brand.
- Includes future-facing modules: interactive 3D vulnerability breakdowns (`/labs`) and a structured notes CMS (`/notes`), each architected for eventual subdomain separation (e.g., `labs.anuragnetwork.com`, `notes.anuragnetwork.com`).

## Brand personality & voice

- Terminal-inspired, hacker-culture aesthetic; confident, technical, achievement-oriented.
- "Victories" framing for vulnerability disclosures; progress-timeline storytelling (journey from 2022 to present).

## Visual design & UX direction

- Dark theme throughout; glowing headline treatment and stats bar in hero.
- Severity color-coding applied to findings (grid) and 3D graph nodes.
- Layout: modular sections — hero, background timeline, victories grid, technical focus pillars (three).
- Labs: self-contained 3D canvas — nodes colored by severity, floating animation, drag-to-rotate, scroll-to-zoom, hover for details.
- Fully responsive with mobile menu; mobile-first performance expectations.

## Decisions, constraints & rationale

- Stack: Astro + Tailwind CSS, chosen for performance and static generation; production build passes with all six pages generating.
- Labs module kept self-contained so subdomain routing requires no main-site changes.
- Notes CMS built on Astro content collections (markdown files with title, description, tags, difficulty, date); designed to allow swap to a headless CMS later.
- Project was scaffolded from scratch after earlier install failures caused by an empty folder — installs/builds now verified clean.
- Build-time route generation required for note pages (static route lists from content collections).

## Open questions & assumptions

- Subdomain hosting/deployment strategy for labs and notes not yet implemented — modules are structured but served from main domain paths.
- No headless CMS selected yet; file-based content collections are the interim approach.
- Sample notes (recon pipeline, IDOR checklist, AD lab setup) are placeholders pending real content.
- Branding details (logo, exact palette tokens, typography) not yet formalized for studio-scale identity.