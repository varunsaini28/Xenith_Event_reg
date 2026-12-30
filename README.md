# Xenith 2.0

Registration, payment verification and QR entry for **Xenith 2.0**, a stand-up comedy night presented by [DSC, the Data Science Club](https://dsc-vitb.vercel.app/) of VIT Bhopal.

A student signs in with their college Google account, pays by UPI, uploads a screenshot and waits for an organiser to check it. Once approved they get a QR ticket, which a volunteer scans at the door. Each ticket works **exactly once**.

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Database](#database)
- [Security](#security)
- [Deployment](#deployment)
- [Event-day checklist](#event-day-checklist)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)

## Features

| Role | What they can do |
|---|---|
| **Student** | Google sign-in (college domain only), register and upload a payment screenshot, track status, resubmit after rejection, download the QR ticket and a 1080×1920 story card |
| **Volunteer** | Scan tickets with the phone camera or from a gallery image, see approved and checked-in counts |
| **Admin** | Everything above, plus: view, search and filter registrations; approve, reject or delete; bulk approve; export CSV, Excel or PDF; edit the event; open or close registration; manage volunteers and admins |

## Architecture

```mermaid
flowchart LR
    B[Browser<br/>Next.js] -->|Google popup| F[Firebase Auth]
    B -->|REST + Bearer token| A[Express API]
    A -->|verify ID token| F
    A -->|SQL| D[(Supabase Postgres)]
    A -->|signed URLs| S[(Private Supabase Storage)]
    B -->|upload and view with signed URL| S
```

| Part | Responsibility |
|---|---|
| `frontend/` | UI, route guarding, QR scanning, Excel and PDF export |
| `backend/` | Authentication, permissions, validation, business rules, QR generation |
| Supabase Postgres | Users, event, registrations, upload ownership |
| Supabase Storage | Payment screenshots (private bucket) |
| Firebase | Google identity only |

The frontend can also run **without any backend**, using an in-browser mock (`frontend/lib/mock-backend.ts`).

## How it works

### Sign-in
1. The browser gets an ID token from Firebase through the Google popup.
2. `POST /auth/login` verifies the token, the verified email and the college domain.
3. The API creates or updates the user and returns its own session token.
4. Later requests send `Authorization: Bearer <token>`.

### Registration
1. The browser asks `POST /payments/upload-url` for a signed upload URL.
2. It uploads the JPG or PNG (max 5 MB) straight to Supabase Storage.
3. It sends the form with the file key to `POST /registrations`.
4. The API checks that the file exists, has a valid type and size, and belongs to this user.
5. The registration is saved as `PENDING`.

### Status lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: submit
    PENDING --> APPROVED: admin approves
    PENDING --> REJECTED: admin rejects with a reason
    REJECTED --> PENDING: resubmit with a new screenshot
    REJECTED --> APPROVED: admin approves
    APPROVED --> REJECTED: admin rejects (not if checked in)
    APPROVED --> CHECKED_IN: scanned at the door
```

`CHECKED_IN` is not a stored status. It is the `checked_in` flag on an `APPROVED` registration.

## Tech stack

| Area | Tools |
|---|---|
| Frontend | Next.js 16.5 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Motion |
| Frontend libraries | Firebase SDK, html5-qrcode, qrcode, ExcelJS, jsPDF, file-saver |
| Backend | Node.js 22+, Express 5, TypeScript |
| Backend libraries | pg, firebase-admin, jsonwebtoken, @supabase/supabase-js, express-rate-limit, qrcode, cors |
| Services | Supabase (Postgres and Storage), Firebase Authentication |
| Package managers | pnpm (frontend), npm (backend) |

## Project structure

```
.
├── backend/
│   ├── src/
│   │   ├── server.ts        # Startup: config, database, storage, Firebase
│   │   ├── app.ts           # Connects all features. Start reading here
│   │   ├── features/        # auth, users, events, payments, registrations,
│   │   │                    # checkin, reports, staff, health
│   │   ├── middleware/      # Access rules, rate limit, body parsing, errors, logging
│   │   ├── integrations/    # Firebase, Supabase Storage
│   │   ├── database/        # Pool, migration runner, repository wiring
│   │   ├── shared/          # Errors, validation, encryption, cache
│   │   └── config/          # Environment variables
│   ├── migrations/          # SQL, applied in order at startup
│   ├── scripts/             # File import, scan load test
│   ├── test/                # End-to-end API test
│   ├── Dockerfile
│   └── README.md            # Backend notes and data migration from AWS
└── frontend/
    ├── app/                 # Pages: /, login, register, dashboard, admin, scan
    ├── components/          # admin/, ui/ and shared components
    ├── hooks/               # useAuth, useApi, useEvent, useRegistration
    ├── lib/                 # api, mock-backend, firebase, config, errors, exporters
    ├── types/               # Shared types
    ├── public/              # Logos and payment QR
    ├── proxy.ts             # Route guard
    ├── DESIGN.md            # Design system
    └── PRODUCT.md           # Product context
```

In a backend feature, `*.routes.ts` lists URLs and who may call them, `*.controller.ts` handles the request and `*.repository.ts` holds the SQL.

## Quick start

### Option A: demo mode (frontend only)

Needs Node.js 22+ and pnpm. No database or Firebase.

```bash
npm install -g pnpm@12.25.1
cd frontend
cp .env.example .env.local
pnpm install
pnpm dev
```

Open <http://localhost:3000> and pick a demo account:

| Account | Lands on |
|---|---|
| `student@vitbhopal.ac.in` | `/dashboard` |
| `volunteer@vitbhopal.ac.in` | `/scan` |
| `admin@vitbhopal.ac.in` | `/admin` |

In demo mode, data stays in your browser. The admin page has tools to add sample data and reset it.

### Option B: full stack

You need a **Supabase project** (required even for local development, for file storage) and, for real Google sign-in, a **Firebase project**.

**1. Supabase:** create a project. Copy the Session pooler connection string, project URL and service role key.

**2. Firebase:** enable only the Google provider, add your domains under Authorized domains, and copy the web app config and project ID. No service-account key is needed.

**3. Backend**

```bash
cd backend
cp .env.example .env     # fill in the values
npm install
npm run dev
curl localhost:8080/healthz    # {"status":"ok"}
```

On startup the API runs migrations, creates the default event, sets up the bootstrap admins and configures the private storage bucket.

**4. Frontend** (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_USE_MOCK_API=false
NEXT_PUBLIC_COLLEGE_DOMAIN=vitbhopal.ac.in
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

```bash
cd frontend
pnpm dev
```

To test without Firebase, leave the Firebase values empty and set `AUTH_ALLOW_DEMO=true` in the backend. Never do this in production.

### Scripts

| Folder | Command | Purpose |
|---|---|---|
| `frontend` | `pnpm dev` / `pnpm build` / `pnpm start` | Develop, build, serve |
| `frontend` | `pnpm lint` | Lint |
| `backend` | `npm run dev` | Run with auto-reload |
| `backend` | `npm run build` / `npm start` | Compile and run |
| `backend` | `npm run typecheck` | Type check |
| `backend` | `npm test` | End-to-end test |

The test is skipped unless `TEST_DATABASE_URL` is set. Use an **empty, throwaway** database, because the test changes data:

```bash
TEST_DATABASE_URL="postgres://user:pass@localhost:5432/xenith_test?sslmode=disable" npm test
```

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | | Postgres connection string |
| `SUPABASE_URL` | Yes | | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | | Secret key, server only |
| `JWT_SECRET` | Yes | | At least 32 characters |
| `ENCRYPTION_KEY` | Yes | | 32 bytes: 64 hex or 44 base64 characters |
| `FIREBASE_PROJECT_ID` | Yes, unless demo auth | | Verifies sign-in tokens |
| `APP_ENV` | No | `development` | Set `production` when deployed |
| `PORT` | No | `8080` | Listen port |
| `DATABASE_CA_CERT` | No | | Path to the CA file, enables certificate verification |
| `DB_POOL_MAX` | No | `15` | Maximum database connections |
| `SUPABASE_BUCKET` | No | `payments` | Screenshot bucket |
| `SESSION_TTL_HOURS` | No | `168` | Session lifetime |
| `COLLEGE_DOMAIN` | No | `vitbhopal.ac.in` | Allowed email domain |
| `BOOTSTRAP_ADMIN_EMAILS` | No | | Comma-separated first admins |
| `ALLOWED_ORIGINS` | No | `http://localhost:3000` | CORS origins, no trailing slash |
| `TRUST_PROXY` | No | `false` | `true` behind a proxy or load balancer |
| `AUTH_ALLOW_DEMO` | No | `false` | Local only; refused when `APP_ENV=production` |

Generate secrets with `openssl rand -hex 32`.

> **Keep `ENCRYPTION_KEY` safe.** Phone numbers and transaction IDs cannot be read again if it is lost or changed.

### Frontend (`frontend/.env.local`)

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | API base URL. Empty means demo mode |
| `NEXT_PUBLIC_USE_MOCK_API` | `true` forces demo mode |
| `NEXT_PUBLIC_COLLEGE_DOMAIN` | Allowed email domain |
| `NEXT_PUBLIC_FIREBASE_*` | `API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `APP_ID` |

All `NEXT_PUBLIC_*` values are visible to users. Never put secrets in them.

## API reference

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/healthz` | Public | Health check |
| GET | `/events/current` | Public | Event details |
| POST | `/auth/login` | Public | Exchange `id_token` for a session |
| GET | `/auth/me` | Signed in | Current user |
| POST | `/auth/logout` | Signed in | Sign out |
| POST | `/payments/upload-url` | Signed in | Get a signed upload URL |
| POST | `/registrations` | Student, admin | Register or resubmit |
| GET | `/registrations/me` | Signed in | Own registration |
| GET | `/qr/me` | Signed in | Own QR ticket (approved only) |
| POST | `/scan` | Volunteer, admin | Check in with `qr_token` |
| GET | `/scan/stats` | Volunteer, admin | Live counts |
| GET | `/registrations` | Admin | List (`status`, `checked_in`, `search`, `page`, `page_size`) |
| GET | `/registrations/:id` | Admin | One registration |
| PATCH | `/registrations/:id/approve` | Admin | Approve |
| PATCH | `/registrations/:id/reject` | Admin | Reject with `reason` |
| POST | `/registrations/bulk-approve` | Admin | Approve all pending |
| DELETE | `/registrations/:id` | Admin | Delete |
| GET | `/payments/:id/view-url` | Admin | View screenshot (`:id` is the registration ID) |
| PATCH | `/events/:id` | Admin | Edit event |
| PATCH | `/events/:id/registration` | Admin | Open or close registration |
| GET | `/admin/stats` | Admin | Totals |
| GET | `/admin/export` | Admin | CSV export |
| GET, POST | `/admin/volunteers` | Admin | List or add staff |
| DELETE | `/admin/volunteers/:id` | Admin | Remove staff |

**Registration body:** `name`, `reg_number` (like `23BCE10123`), `phone` (10-digit mobile), `stay_type` (`HOSTELLER` or `DAY_SCHOLAR`), `transaction_id` (6–40 characters), `referral` (optional), `payment_s3_key`. The `s3` name is historical; files are in Supabase.

**Errors** look like this:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Please fix the highlighted fields.", "details": {} } }
```

Common codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `INVALID_DOMAIN`, `REGISTRATION_CLOSED`, `ALREADY_REGISTERED`, `NOT_APPROVED`, `INVALID_QR`, `ALREADY_CHECKED_IN`, `INVALID_STATE`.

**Rate limits** (per IP, per minute): login 20, upload URL 30, register 5, own registration 15, QR ticket 10.

## Database

| Table | Holds |
|---|---|
| `users` | Email, name, role (`student`, `volunteer`, `admin`) |
| `events` | Name, date, venue, price, registration switch. The oldest row is the current event |
| `uploads` | Which user owns which uploaded file |
| `registrations` | Student details, screenshot key, status, QR token, check-in |
| `schema_migrations` | Applied migrations |

Rules enforced by the database: one registration per user per event, one active registration per registration number, and unique QR tokens and screenshot keys.

To change the schema, add a new numbered file in `backend/migrations/`. Do not edit applied ones.

## Security

- The **API enforces all permissions**. `proxy.ts` and `ProtectedRoute` only improve the user experience.
- Only verified Google accounts on the college domain can sign in.
- Phone numbers and transaction IDs are encrypted with AES-256-GCM.
- Screenshots are private; admin view links expire after 60 seconds.
- Row Level Security blocks direct access to tables through Supabase's public key.
- Check-in is a single atomic update, so two simultaneous scans admit only one person.
- CSV export guards against spreadsheet formula injection.

Never commit `.env` files or the service role key.

## Deployment

**Backend:** any Node or Docker host (Render, Railway, Fly.io).

```bash
cd backend
docker build -t xenith-api .
docker run --env-file .env -p 8080:8080 xenith-api
```

Set `APP_ENV=production`, `AUTH_ALLOW_DEMO=false`, `TRUST_PROXY=true` and `ALLOWED_ORIGINS` to your frontend URL. Host the API in the same region as Supabase.

**Frontend:** deploy `frontend/` to Vercel (set it as the root directory). Add the variables, set `NEXT_PUBLIC_USE_MOCK_API=false`, and rebuild after any change. The build downloads Google Fonts, so it needs internet access.

## Event-day checklist

- [ ] Confirm date, time, venue and fee in the admin page.
- [ ] Replace `frontend/public/payment/qrcode.png` with the verified payment QR and test a small payment.
- [ ] Update the payment instructions; the seeded text uses a placeholder UPI ID (`dsc@upi`).
- [ ] Add all volunteers.
- [ ] Test scanning on real phones over HTTPS.
- [ ] Scan a test ticket twice and confirm the second is refused.
- [ ] Export the approved list as an offline backup.
- [ ] Test the rate limits on campus Wi-Fi.

## Troubleshooting

| Problem | Check |
|---|---|
| API exits at startup | The log names the missing or invalid variable |
| Database connection fails | Use the Session pooler string and check the password |
| CORS error | Exact frontend origin in `ALLOWED_ORIGINS` |
| Google `unauthorized-domain` | Add the domain in Firebase |
| Sample data appears in production | API URL is empty or mock mode is on |
| Camera not working | Allow permission; use HTTPS or `localhost` |
| `429 Too many requests` | Rate limit reached; check `TRUST_PROXY` behind a proxy |
| `503 Server is busy` | Database pool is full; check `DB_POOL_MAX` |

## Known limitations

- **Duplicate UPI transaction IDs are not blocked** by the real API (the demo mock does block them). Admins should check for reused IDs while reviewing.
- **Shared Wi-Fi can hit rate limits**, because many students may share one IP. Only 5 registration attempts per minute are allowed per IP.
- Routing cookies last 1 day while the API session lasts 7 days by default.
- Caches and rate limits are kept in memory, so they are separate on each server instance.
- Uploaded screenshots that are never submitted are not cleaned up automatically.
- `frontend/PRODUCT.md` and some code comments still mention the earlier Go and S3 setup. The current backend is TypeScript with Supabase.

## Contributing

1. Create a branch: `git checkout -b feat/short-name`.
2. Run `pnpm lint` and `pnpm build` in `frontend/`.
3. Run `npm run typecheck` and `npm test` in `backend/`.
4. Keep `frontend/types`, the API responses, error codes and the mock backend in step.
5. Open a pull request explaining the change and how you tested it.

## Team

Built by DSC, VIT Bhopal. Original frontend ownership: **Nikhil** (foundation, auth, home), **Shresth** (student journey), **Aarush** (admin and scanner).

## License

No license file is included. Ask the DSC maintainers before reusing the code or brand assets.