import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatIsoDate(
  isoDate: string | null | undefined,
  locale?: string,
): string | null {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatTimestamp(
  ms: number | null | undefined,
  locale?: string,
): string {
  if (!ms) return '';
  return new Date(ms).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const AVATAR_GRADIENTS = [
  'from-emerald-600 to-teal-500 text-white shadow-emerald-600/20',
  'from-rose-600 to-pink-500 text-white shadow-rose-600/20',
  'from-amber-500 to-orange-500 text-white shadow-amber-500/20',
  'from-indigo-600 to-violet-500 text-white shadow-indigo-600/20',
  'from-cyan-600 to-sky-500 text-white shadow-cyan-600/20',
  'from-fuchsia-600 to-rose-500 text-white shadow-fuchsia-600/20',
] as const;

export function getAvatarStyle(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]!;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}
