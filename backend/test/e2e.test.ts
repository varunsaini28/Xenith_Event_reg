// Full API flow against a real Postgres (an EMPTY throwaway database) with in-memory storage.
//   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/xenith_test?sslmode=disable npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { initCrypto } from '../src/shared/crypto.js';
import { connect, migrate } from '../src/database/pool.js';
import { createRepositories } from '../src/database/repositories.js';
import { sessions } from '../src/features/auth/session.js';
import { createApp } from '../src/app.js';
import type { AddressInfo } from 'node:net';
import type { Deps } from '../src/shared/deps.js';

const url = process.env.TEST_DATABASE_URL;

test('API flow', { skip: !url && 'set TEST_DATABASE_URL' }, async (t) => {
  initCrypto('11'.repeat(32));
  const db = connect(url!);
  await migrate(db);
  await migrate(db); // second run is a no-op
  const repos = createRepositories(db);
  const files = new Map<string, { size: number; contentType: string }>();
  const storage = {
    presignPut: async (k: string) => `https://storage.test/${k}`,
    presignGet: async (k: string) => `https://storage.test/view/${k}`,
    head: async (k: string) => files.get(k) ?? Promise.reject(new Error('missing')),
    remove: async (k: string) => files.delete(k),
  };
  const cfg = {
    collegeDomain: 'vitbhopal.ac.in', allowDemoAuth: true, trustProxy: true, bootstrapAdmins: ['boss@vitbhopal.ac.in'],
    allowedOrigins: ['http://localhost:3000'], maxUploadBytes: 5242880, uploadUrlTtl: 7200, viewUrlTtl: 60,
  };
  const deps: Deps = { cfg: cfg as Deps['cfg'], repos, storage, sessions: sessions('s'.repeat(32), 3600), verifyFirebase: null };
  const server = createApp(deps).listen(0);
  t.after(async () => { server.close(); await db.end(); });
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;

  let ip = 0;
  async function call(method: string, path: string, token?: string | null, body?: unknown, status = 200, from = `10.0.${++ip >> 8}.${ip & 255}`) {
    const res = await fetch(base + path, {
      method,
      headers: { 'X-Forwarded-For': from, ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    assert.equal(res.status, status, `${method} ${path}: ${text}`);
    return res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text;
  }
  const login = async (email: string): Promise<string> => (await call('POST', '/auth/login', null, { id_token: `demo:${email}` })).token;

  const admin = await login('boss@vitbhopal.ac.in');
  const student = await login('asha.rao23@vitbhopal.ac.in');
  const other = await login('ravi@vitbhopal.ac.in');
  await call('POST', '/auth/login', null, { id_token: 'demo:x@gmail.com' }, 403);
  await call('POST', '/auth/login', null, '{bad', 400);
  assert.equal((await call('GET', '/auth/me', student)).name, 'Asha Rao');
  await call('GET', '/auth/me', null, undefined, 401);
  await call('GET', '/auth/me', 'junk', undefined, 401);
  await call('GET', '/admin/stats', student, undefined, 403);
  await call('GET', '/nope', null, undefined, 404);
  await call('DELETE', '/events/current', null, undefined, 405);
  await call('GET', '/healthz');

  const ev = await call('GET', '/events/current');
  assert.equal(ev.price, 199);
  assert.equal((await call('PATCH', `/events/${ev.id}`, admin, { price: 249, description: null })).price, 249);
  assert.ok((await call('PATCH', `/events/${ev.id}`, admin, { price: 1.5, date: 'x' }, 400)).error.details.date);
  await call('PATCH', `/events/${ev.id}/registration`, admin, {}, 400);

  const upload = async (token: string): Promise<string> => {
    const u = await call('POST', '/payments/upload-url', token, { file_name: 'a.png', content_type: 'image/png', size: 100 });
    files.set(u.key, { size: 100, contentType: 'image/png' });
    return u.key;
  };
  const key = await upload(student);
  const form = { name: 'Asha Rao', reg_number: '23bce 10123', phone: '+91 98765-43210', stay_type: 'HOSTELLER', transaction_id: 'TXN123456', referral: '=cmd', payment_s3_key: key };
  await call('GET', '/registrations/me', student, undefined, 404);
  assert.ok((await call('POST', '/registrations', other, form, 400)).error.details.payment_s3_key, 'cannot use another user’s upload');
  const reg = await call('POST', '/registrations', student, form, 201);
  assert.equal(reg.phone, '9876543210');
  assert.equal(reg.qr_token, undefined);
  const raw = (await db.query('SELECT phone, transaction_id FROM registrations')).rows[0];
  assert.notEqual(raw.phone, '9876543210');
  assert.notEqual(raw.transaction_id, 'TXN123456');
  await call('POST', '/registrations', student, form, 409);
  const dup = await call('POST', '/registrations', other, { ...form, payment_s3_key: await upload(other) }, 409);
  assert.match(dup.error.message, /registration number/);

  await call('GET', '/qr/me', student, undefined, 403);
  await call('PATCH', `/registrations/${reg.id}/reject`, admin, { reason: 'blurry' });
  await call('POST', '/registrations', student, form, 400); // same screenshot again
  await call('POST', '/registrations', student, { ...form, payment_s3_key: await upload(student) }, 201);
  assert.equal(files.has(key), false, 'old screenshot removed');

  assert.equal((await call('GET', '/registrations?search=98765&status=ALL', admin)).total, 1);
  assert.equal((await call('GET', '/registrations?page=2', admin)).items.length, 0);
  await call('GET', `/payments/${reg.id}/view-url`, admin);
  assert.equal((await call('POST', '/registrations/bulk-approve', admin)).approved, 1);
  const qr = await call('GET', '/qr/me', student);
  assert.match(qr.image, /^data:image\/png;base64,/);
  assert.ok((await call('POST', '/scan', admin, { qr_token: qr.qr_token })).checked_in_at);
  assert.equal((await call('POST', '/scan', admin, { qr_token: qr.qr_token }, 409)).error.code, 'ALREADY_CHECKED_IN');
  await call('POST', '/scan', admin, { qr_token: 'nope' }, 404);
  await call('PATCH', `/registrations/${reg.id}/reject`, admin, { reason: 'late' }, 409);
  assert.deepEqual(await call('GET', '/scan/stats', admin), { checked_in: 1, approved: 1 });
  assert.match(await call('GET', '/admin/export', admin), /,'=cmd,APPROVED,true,/);

  const vol = await call('POST', '/admin/volunteers', admin, { email: 'ravi@vitbhopal.ac.in' }, 201);
  await call('POST', '/admin/volunteers', admin, { email: 'ravi@vitbhopal.ac.in' }, 409);
  await call('GET', '/scan/stats', other);
  await call('DELETE', `/admin/volunteers/${vol.id}`, admin, undefined, 204);
  await call('GET', '/scan/stats', other, undefined, 403);
  await call('DELETE', `/registrations/${reg.id}`, admin, undefined, 204);
  await call('GET', `/registrations/${reg.id}`, admin, undefined, 404);

  // 100 scanners hit the same ticket at once: exactly one may get in.
  const k2 = await upload(student);
  const r2 = await call('POST', '/registrations', student, { ...form, payment_s3_key: k2 }, 201);
  await call('PATCH', `/registrations/${r2.id}/approve`, admin);
  const ticket = (await call('GET', '/qr/me', student)).qr_token;
  const results = await Promise.all(Array.from({ length: 100 }, () =>
    fetch(`${base}/scan`, { method: 'POST', headers: { Authorization: `Bearer ${admin}` }, body: JSON.stringify({ qr_token: ticket }) })
      .then(async (r) => { await r.text(); return r.status; })));
  assert.equal(results.filter((s) => s === 200).length, 1);
  assert.equal(results.filter((s) => s === 409).length, 99);

  for (let i = 0; i < 20; i++) await call('POST', '/auth/login', null, {}, 401, '10.9.9.9');
  await call('POST', '/auth/login', null, {}, 429, '10.9.9.9');
});
