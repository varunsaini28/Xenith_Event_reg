export function nameFromEmail(email: string): string {
  const local = email.split('@')[0]!;
  const words = local.split(/[._-]+/).map((p) => p.replace(/^[0-9]+|[0-9]+$/g, '')).filter(Boolean)
    .map((p) => p[0]!.toUpperCase() + p.slice(1).toLowerCase());
  return words.join(' ') || local;
}
