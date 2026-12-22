import type { BlogCategory, LeadStatus, SocialPlatform } from './types';

export const SOCIAL_PLATFORMS: readonly SocialPlatform[] = [
  'Facebook',
  'X',
  'Instagram',
  'LinkedIn',
  'TikTok',
  'WhatsApp',
  'Pinterest',
  'Website',
  'Referral',
];

export const LEAD_STATUSES: readonly LeadStatus[] = ['New', 'Contacted', 'Booked', 'Converted'];

export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  'Hair Care',
  'Protective Styles',
  'Color Guide',
  'Salon News',
];

export const LIMITS = {
  idMax: 128,
  nameMax: 100,
  emailMax: 180,
  phoneMin: 5,
  phoneMax: 40,
  urlMax: 500,
  notesMax: 500,
  stylistMax: 80,
  handleMax: 80,
  blogTitleMin: 3,
  blogTitleMax: 140,
  blogExcerptMin: 10,
  blogExcerptMax: 320,
  blogContentMin: 20,
  blogContentMax: 8000,
  chatTextMax: 1000,
  chatLastMessageMax: 300,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const TIME_PATTERN = /^[0-9]{2}:[0-9]{2}$/;
export const REF_PATTERN = /^[A-Z0-9-]+$/;

export function cleanText(value: string, maxLength: number): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLength);
}

export function cleanMultiline(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeEmail(value: string): string {
  return value.trim().toLowerCase().slice(0, LIMITS.emailMax);
}

export function sanitizePhone(value: string): string {
  return value.trim().slice(0, LIMITS.phoneMax);
}

export function isValidEmail(value: string): boolean {
  const email = sanitizeEmail(value);
  return email.length >= 3 && email.length <= LIMITS.emailMax && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(value: string): boolean {
  const phone = sanitizePhone(value);
  return phone.length >= LIMITS.phoneMin && phone.length <= LIMITS.phoneMax;
}

export function generateDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'doc';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${rand}`.slice(0, LIMITS.idMax);
}

export function generateReferenceCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TH-${suffix}`;
}

export function digitsOnly(phone: string | undefined | null): string {
  return (phone || '').replace(/[^\d]/g, '');
}

export function formatZar(amount: number): string {
  return `R${amount.toLocaleString('en-ZA')}`;
}

export function formatRelativeTime(date: Date | null): string {
  if (!date) return 'Just now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}
