type FloatingCtaDisplayMode = 'per-session' | 'every-load' | 'cooldown';

// Edit this object to update the community invite, copy, or display behavior.
// The destination must be an absolute HTTPS URL; invalid destinations fail the build.
export const floatingCta = {
  enabled: true,
  badge: 'COMMUNITY CHANNEL',
  title: 'Join Anurag on Telegram',
  description: 'Security writeups, CTF breakdowns, and new visual lab drops—delivered to your feed.',
  highlights: ['Daily AppSec Notes', 'CTF Writeups', 'New 3D Labs'],
  ctaLabel: 'Join Telegram Channel',
  ctaUrl: 'https://t.me/your_telegram_handle',
  secondaryLabel: 'Maybe later',
  delayMs: 650,
  displayMode: 'every-load' satisfies FloatingCtaDisplayMode,
} as const;

const destinationIsValid = (() => {
  if (!/^https:\/\//i.test(floatingCta.ctaUrl)) return false;
  try {
    const url = new URL(floatingCta.ctaUrl);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
})();

if (floatingCta.enabled && !destinationIsValid) {
  throw new Error('Floating community CTA must use a valid HTTPS destination without credentials.');
}

export const floatingCtaDestination = destinationIsValid ? new URL(floatingCta.ctaUrl).href : null;
