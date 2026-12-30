# Xenith 2.0 backend (TypeScript + Express)

Express 5, Supabase (Postgres + private Storage), Firebase Google sign-in. Same endpoints,
JSON shapes and error codes as the Go version. Needs Node 22+.

## Folder structure
```
src/
  server.ts            starts the app (config, database, storage, Firebase)
  app.ts               plugs every feature into Express. Start reading here
  features/
    auth/              sign-in, current user, session tokens
    users/             user records
    events/            event details, open/close registration
    payments/          screenshot upload and view links
    registrations/     register, list, approve, reject, delete
    checkin/           student QR, door scanning, live counter
    reports/           admin stats and CSV export
    staff/             add/remove volunteers and admins
    health/            /healthz
  middleware/          access rules, rate limit, body parsing, logging, error handling
  integrations/        Firebase and Supabase Storage
  database/            connection, migrations runner, repository wiring
  shared/              errors, validation, encryption, cache
  config/              environment variables
  types/               Express type additions
migrations/            SQL files, applied in order at startup
scripts/               file import, scan load test
test/                  end-to-end test
```
Inside a feature: `*.routes.ts` lists the URLs and who may call them, `*.controller.ts` handles
the request, `*.repository.ts` holds the SQL. To trace a bug, start at the URL in the routes file.

## Setup
1. **Supabase**: create a project. Copy the Session pooler connection string, the project URL and the
   service role key into `.env`.
2. **Firebase**: Authentication > Sign-in method > enable Google only; add your frontend domain under
   Authorized domains; copy the Project ID. No service-account key is needed.
3. Run:
```bash
cp .env.example .env   # fill it in
npm install
npm run build
npm start          # or: npm run dev
curl localhost:8080/healthz
```
On startup it creates the tables, turns on Row Level Security (so the public anon key cannot read them)
and creates the private `payments` bucket (JPG/PNG, max 5 MB).

## Moving existing data from AWS
Keep the same `ENCRYPTION_KEY`. Do this while the old server is stopped, after the new one has started once.
```bash
pg_dump "$RDS_URL" --data-only --no-owner -t public.users -t public.events -t public.uploads -t public.registrations -f data.sql
psql "$SUPABASE_DB_URL" -c "TRUNCATE users, events, uploads, registrations"   # NEW database only: removes seed rows
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 --single-transaction -f data.sql
aws s3 sync s3://YOUR-BUCKET/payments ./s3-dump/payments
npx tsx scripts/import-files.ts ./s3-dump
```

## Endpoints
| Method | Path | Who |
|---|---|---|
| POST | /auth/login | public |
| GET / POST | /auth/me, /auth/logout | signed in |
| GET | /events/current, /healthz | public |
| PATCH | /events/:id, /events/:id/registration | admin |
| POST | /payments/upload-url | signed in |
| GET | /payments/:id/view-url | admin |
| POST | /registrations | student, admin |
| GET | /registrations/me, /qr/me | signed in |
| GET | /registrations, /registrations/:id | admin |
| PATCH | /registrations/:id/approve, /registrations/:id/reject | admin |
| POST | /registrations/bulk-approve | admin |
| DELETE | /registrations/:id | admin |
| POST / GET | /scan, /scan/stats | volunteer, admin |
| GET | /admin/stats, /admin/export | admin |
| GET / POST / DELETE | /admin/volunteers | admin |

## Differences from the Go version
- Upload URLs last 2 hours (fixed by Supabase), not 5 minutes. Type and size limits are enforced by the bucket.
- Admin search now matches phone and transaction ID (the Go SQL filtered those matches out).
- Rate-limit responses are JSON.

## QR scanning under load
- One atomic UPDATE per ticket, so simultaneous scans of one ticket let exactly one person in.
- On scan routes the staff user is cached for 5 s. Removing someone clears it on that server instance;
  with several instances, the others catch up within 5 s.
- The scan counter runs at most one COUNT query per second.
- A busy database returns 503 with Retry-After; the scanner should retry.
- Throughput depends mostly on distance to the database: host the API in the same region as Supabase,
  and set DB_POOL_MAX to match your pooler size. Test your deployment with `scripts/load-scan.ts`.

## Deploy
Any Node or Docker host (Render, Railway, Fly.io...). Set `APP_ENV=production`, `TRUST_PROXY=true`.

## Tests
```bash
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/empty_test_db?sslmode=disable npm test
```
Use an empty throwaway database: the test writes and changes data.
