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
  },
  activeSection: 'home',
} as const;

export function isOwnDomain(href: string): boolean {
  try {
    const hostname = new URL(href, site.url).hostname.toLowerCase();
    return hostname === 'techbyanurag.me' || hostname.endsWith('.techbyanurag.me');
  } catch {
    return false;
  }
}
