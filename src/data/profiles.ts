// Editable profile registry: replace handle-placeholder, badge/status values, and URLs in this file.
// Each entry is rendered automatically on the home page and can also be used by a dedicated /profiles page.
export type ProfileCategory = 'Labs & CTFs' | 'Bug Bounty' | 'Code & Community';

export interface SecurityProfile {
  name: string;
  handle: string;
  category: ProfileCategory;
  accent: 'cyan' | 'emerald' | 'violet' | 'amber';
  url: string;
  metrics: Array<{ label: string; value: string }>;
  badge?: string;
  focus: string;
  placeholder?: boolean;
}

export const profiles: SecurityProfile[] = [
  { name: 'TryHackMe', handle: 'handle-placeholder', category: 'Labs & CTFs', accent: 'cyan', url: 'https://tryhackme.com/', metrics: [{ label: 'Rank', value: 'Update in profiles.ts' }, { label: 'Rooms', value: '—' }, { label: 'Streak', value: '—' }], badge: 'Badge slot', focus: 'Rooms and defensive/offensive labs', placeholder: true },
  { name: 'PortSwigger Web Security Academy', handle: 'handle-placeholder', category: 'Labs & CTFs', accent: 'amber', url: 'https://portswigger.net/web-security', metrics: [{ label: 'Labs', value: '—' }, { label: 'Track', value: 'Apprentice / Practitioner / Expert' }], badge: 'Update profile', focus: 'Web exploitation and methodology', placeholder: true },
  { name: 'pwn.college', handle: 'handle-placeholder', category: 'Labs & CTFs', accent: 'violet', url: 'https://pwn.college/', metrics: [{ label: 'Belts', value: '—' }, { label: 'Modules', value: '—' }], badge: 'Update profile', focus: 'Binary exploitation and systems security', placeholder: true },
  { name: 'OverTheWire', handle: 'handle-placeholder', category: 'Labs & CTFs', accent: 'emerald', url: 'https://overthewire.org/wargames/', metrics: [{ label: 'Wargames', value: '—' }], focus: 'Linux and reverse-engineering fundamentals', placeholder: true },
  { name: 'HackerOne', handle: 'handle-placeholder', category: 'Bug Bounty', accent: 'emerald', url: 'https://hackerone.com/', metrics: [{ label: 'Reports', value: '—' }, { label: 'Scope', value: 'Update scope focus' }], focus: 'Authorized web/API assessments', placeholder: true },
  { name: 'Bugcrowd', handle: 'handle-placeholder', category: 'Bug Bounty', accent: 'amber', url: 'https://bugcrowd.com/', metrics: [{ label: 'Profile', value: '—' }, { label: 'Scope', value: 'Update scope focus' }], focus: 'Bug bounty and responsible disclosure', placeholder: true },
  { name: 'Intigriti', handle: 'handle-placeholder', category: 'Bug Bounty', accent: 'violet', url: 'https://www.intigriti.com/', metrics: [{ label: 'Profile', value: '—' }, { label: 'Scope', value: 'Update scope focus' }], focus: 'Web, mobile, and API security', placeholder: true },
  { name: 'YesWeHack', handle: 'handle-placeholder', category: 'Bug Bounty', accent: 'cyan', url: 'https://www.yeswehack.com/', metrics: [{ label: 'Profile', value: '—' }, { label: 'Scope', value: 'Update scope focus' }], focus: 'Authorized vulnerability research', placeholder: true },
  { name: 'Hack The Box', handle: 'handle-placeholder', category: 'Labs & CTFs', accent: 'emerald', url: 'https://www.hackthebox.com/', metrics: [{ label: 'Rank', value: '—' }, { label: 'Machines', value: '—' }], focus: 'Offensive labs and active exploitation', placeholder: true },
  { name: 'GitHub', handle: 'handle-placeholder', category: 'Code & Community', accent: 'violet', url: 'https://github.com/', metrics: [{ label: 'Repos', value: '—' }, { label: 'Contributions', value: '—' }], focus: 'Security tooling and open-source code', placeholder: true },
  { name: 'LinkedIn', handle: 'handle-placeholder', category: 'Code & Community', accent: 'cyan', url: 'https://linkedin.com/', metrics: [{ label: 'Network', value: '—' }], focus: 'Professional security profile', placeholder: true },
];
