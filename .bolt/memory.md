# Project memory

## Product intent & audience

- Anurag Network: personal cybersecurity portfolio + hub ("modular orchestrator") for a security researcher.
- Showcases: professional background, confirmed vulnerability findings ("victories"), technical focus areas.
- Audiences: recruiters, security community, peers; long-term goal of scaling into a professional studio brand.
- Standalone module: interactive 3D vulnerability graph at `https://visualize.techbyanurag.me`, maintained in `Ixcey-nous25/3D-techbyanurag`. Notes are maintained separately at `notes.techbyanurag.me` in `Ixcey-nous25/notes-techbyanurag`.

## Brand personality & voice

- Terminal-inspired, hacker-culture aesthetic; confident, technical, achievement-oriented.
- "Victories" framing for disclosures; progress-timeline storytelling (2022 → present).

## Visual design & UX direction

- Dark theme; glowing headline treatment and stats bar in hero.
- Severity color-coding on findings grid and 3D graph nodes.
- Modular sections: hero, background timeline, victories grid, three technical focus pillars.
- Labs: self-contained 3D canvas — severity-colored nodes, floating animation, drag-to-rotate, scroll-to-zoom, hover details; verified dependency-free.
- Icon system: IconScout-sourced vectors inlined in the site (no external icon requests).
- Fully responsive with mobile menu; enterprise polish: sitemap, robots.txt, canonical URLs, Open Graph meta, theme color.

## Decisions, constraints & rationale

- Stack: Astro + Tailwind CSS (performance, static generation); production build passes with all seven pages.
- Single site config maps every module to its production origin; switching to subdomains needs DNS changes only, no code edits.
- Visualization is deployed independently at `visualize.techbyanurag.me`; the main site links to that origin through `src/config/site.ts`.
- Notes CMS is isolated in the `notes-techbyanurag` repository.
- Simple Analytics embedded in main layout: privacy-focused, cookieless, loads only on production builds, toggled via site config.
- New `/architecture` page documents three-module map, delivery flow, and analytics posture (ToDiagram Pro-style flows).
- Scaffolded from scratch after earlier install failures; installs/builds verified clean.

## Open questions & assumptions

- Visualization subdomain DNS and TLS are active. Notes already use their separate repository and subdomain.
- Site config domain is a placeholder (`anuragnetwork.com`); real domain must be set at launch.
- Site not yet registered in Simple Analytics dashboard; metrics won't flow until then.
- No headless CMS selected; file-based collections are interim.
- Logo, exact palette tokens, and typography not yet formalized for studio-scale identity.