// Small in-memory TTL cache. Concurrent callers for the same key share ONE database query.
export function ttlCache<T>(ttlMs: number, load: (key: string) => Promise<T>) {
  const entries = new Map<string, { value: Promise<T>; expires: number }>();
  return {
    get(key: string): Promise<T> {
      const hit = entries.get(key);
      if (hit && hit.expires > Date.now()) return hit.value;
      const value = load(key);
      entries.set(key, { value, expires: Date.now() + ttlMs });
      value.catch(() => entries.delete(key));
      return value;
    },
    clear: () => entries.clear(),
  };
}
