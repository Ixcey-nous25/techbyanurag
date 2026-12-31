export const site = {
  name: 'Anurag Network',
  tagline: 'Cybersecurity portfolio & hub',
  description:
    'Offensive security portfolio, vulnerability breakdowns, and study notes by Anurag.',
  // Production origin — update when the main domain goes live.
  url: 'https://techbyanurag.me',
  // Decoupled module map. Each entry can be deployed to its own subdomain
  // without code changes: point the DNS record and set the origin here.
  modules: {
    home: 'https://techbyanurag.me/',
    architecture: 'https://techbyanurag.me/architecture',
    visualizations: 'https://visualize.techbyanurag.me/',
    notes: 'https://notes.techbyanurag.me/',
    contact: 'https://techbyanurag.me/contact',
  },
  contact: {
    email: '',
    profiles: [] as Array<{ label: string; href: string }>,
  },
  activeSection: 'home',
  analytics: {
    // Privacy-focused metrics via Simple Analytics (Student Pack).
    // Create the site in the Simple Analytics dashboard, then flip enabled
    // to true — the script only loads in production builds.
    enabled: true,
    domain: 'techbyanurag.me',
  },
} as const;
