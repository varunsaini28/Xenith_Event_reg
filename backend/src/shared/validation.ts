import type { Request } from 'express';
import { badRequest, notFound } from './errors.js';

// Like Go's struct decoding: a missing/null field gets the zero value, a wrong type is rejected.
type Kinds = { string: string; integer: number; boolean: boolean | null };

export function fields<S extends Record<string, keyof Kinds>>(body: Record<string, unknown>, spec: S): { [K in keyof S]: Kinds[S[K]] } {
  const zero: Kinds = { string: '', integer: 0, boolean: null };
  const out: Record<string, unknown> = {};
  for (const [name, type] of Object.entries(spec)) {
    const v = body[name];
    if (v === undefined || v === null) out[name] = zero[type];
    else if (type === 'integer' ? Number.isSafeInteger(v) : typeof v === type) out[name] = v;
    else throw badRequest('Invalid request body.');
  }
  return out as { [K in keyof S]: Kinds[S[K]] };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function pathId(req: Request): string {
  if (!UUID.test(req.params.id as string)) throw notFound();
  return req.params.id as string;
}

export const query = (req: Request, name: string) => {
  const v = req.query[name];
  return String((Array.isArray(v) ? v[0] : v) ?? '');
};

export function isCollegeEmail(email: string, domain: string): boolean {
  const e = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.slice(e.lastIndexOf('@') + 1) === domain;
}

export const charCount = (s: string) => [...s].length;
