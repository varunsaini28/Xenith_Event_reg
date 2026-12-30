import { charCount } from '../../shared/validation.js';

export const REG_NUMBER = /^[0-9]{2}[A-Z]{2,4}[0-9]{4,6}$/;
export const PHONE = /^[6-9][0-9]{9}$/;
export const normalizeRegNumber = (v: string) => v.replace(/\s+/g, '').toUpperCase();

export function normalizePhone(v: string): string {
  const s = v.replace(/[ -]/g, '');
  for (const p of ['+91', '91', '0']) {
    if (s.startsWith(p) && s.length - p.length === 10 && /[6-9]/.test(s[p.length]!)) return s.slice(p.length);
  }
  return s;
}

export function nameError(v: string): string {
  const n = charCount(v.trim());
  if (n === 0) return 'Enter your full name.';
  if (n < 2) return 'Name is too short.';
  if (n > 80) return 'Name is too long.';
  return '';
}
