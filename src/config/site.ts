export const site = {
  name: 'Anurag Network',
  tagline: 'Cybersecurity portfolio & hub',
  description:
    'Offensive security portfolio, vulnerability breakdowns, and study notes by Anurag.',
  // Production origin — update when the main domain goes live.
  url: 'https://anuragnetwork.com',
  // Decoupled module map. Each entry can be deployed to its own subdomain
  // without code changes: point the DNS record and set the origin here.
  modules: {
    main: '/',
    labs: 'https://labs.anuragnetwork.com',
    notes: 'https://notes.anuragnetwork.com',
  },
  analytics: {
    // Privacy-focused metrics via Simple Analytics (Student Pack).
    // Create the site in the Simple Analytics dashboard, then flip enabled
    // to true — the script only loads in production builds.
    enabled: true,
    domain: 'anuragnetwork.com',
  },
} as const;
