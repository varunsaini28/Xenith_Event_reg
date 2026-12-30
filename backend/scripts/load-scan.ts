// Load test for POST /scan. Uses REAL tickets if given (they get checked in!), else invalid ones.
//   API=http://localhost:8080 TOKEN=<volunteer session token> npx tsx scripts/load-scan.ts 2000 200
const { API = 'http://localhost:8080', TOKEN, TICKETS } = process.env;
const total = Number(process.argv[2] ?? 1000);
const concurrency = Number(process.argv[3] ?? 100);
if (!TOKEN) throw new Error('set TOKEN to a volunteer or admin session token');
const tickets = TICKETS ? (await import('node:fs')).readFileSync(TICKETS, 'utf8').split('\n').filter(Boolean) : [];

const times: number[] = [];
const statuses: Record<string, number> = {};
let next = 0;
const start = performance.now();
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (next < total) {
    const i = next++;
    const t = performance.now();
    let status: string;
    try {
      const res = await fetch(`${API}/scan`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ qr_token: tickets[i % tickets.length] ?? `load-test-${i}` }),
      });
      await res.text();
      status = String(res.status);
    } catch {
      status = 'network error';
    }
    times.push(performance.now() - t);
    statuses[status] = (statuses[status] ?? 0) + 1;
  }
}));
const seconds = (performance.now() - start) / 1000;
times.sort((a, b) => a - b);
const pct = (p: number) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * p))]!);
console.log({ total, concurrency, perSecond: Math.round(total / seconds), p50ms: pct(0.5), p95ms: pct(0.95), p99ms: pct(0.99), statuses });
