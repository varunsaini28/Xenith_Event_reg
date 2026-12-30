const get = (k: string, def = '') => (process.env[k] ?? '').trim() || def;
const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
const bool = (k: string) => ['1', 't', 'true'].includes(get(k).toLowerCase());

export function loadConfig() {
  const hours = Number.parseInt(get('SESSION_TTL_HOURS'), 10);
  const c = {
    env: get('APP_ENV', 'development'),
    port: Number(get('PORT', '8080')),
    databaseUrl: get('DATABASE_URL'),
    jwtSecret: process.env.JWT_SECRET ?? '',
    sessionTtlSeconds: (hours > 0 ? hours : 168) * 3600,
    encryptionKey: get('ENCRYPTION_KEY'),
    collegeDomain: get('COLLEGE_DOMAIN', 'vitbhopal.ac.in').toLowerCase(),
    firebaseProjectId: get('FIREBASE_PROJECT_ID'),
    allowDemoAuth: bool('AUTH_ALLOW_DEMO'),
    bootstrapAdmins: list(get('BOOTSTRAP_ADMIN_EMAILS')).map((e) => e.toLowerCase()),
    allowedOrigins: list(get('ALLOWED_ORIGINS', 'http://localhost:3000')),
    trustProxy: bool('TRUST_PROXY'),
    supabaseUrl: get('SUPABASE_URL'),
    supabaseKey: get('SUPABASE_SERVICE_ROLE_KEY'),
    bucket: get('SUPABASE_BUCKET', 'payments'),
    maxUploadBytes: 5 * 1024 * 1024,
    uploadUrlTtl: 7200, // fixed by Supabase for signed upload URLs
    viewUrlTtl: 60,
    dbPoolMax: Number(get('DB_POOL_MAX', '15')),
  };

  const errs: string[] = [];
  if (!c.databaseUrl) errs.push('DATABASE_URL is required');
  if (c.jwtSecret.length < 32) errs.push('JWT_SECRET is required and must be at least 32 characters');
  if (!c.encryptionKey) errs.push('ENCRYPTION_KEY is required');
  if (!c.supabaseUrl) errs.push('SUPABASE_URL is required');
  if (!c.supabaseKey) errs.push('SUPABASE_SERVICE_ROLE_KEY is required');
  if (!c.firebaseProjectId && !c.allowDemoAuth) errs.push('FIREBASE_PROJECT_ID is required (or set AUTH_ALLOW_DEMO=true for local dev)');
  if (c.allowDemoAuth && c.env === 'production') errs.push('AUTH_ALLOW_DEMO must not be enabled when APP_ENV=production');
  for (const a of c.bootstrapAdmins) {
    if (!a.endsWith('@' + c.collegeDomain)) errs.push(`BOOTSTRAP_ADMIN_EMAILS: "${a}" is not an @${c.collegeDomain} address`);
  }
  if (errs.length) throw new Error(errs.join('\n'));
  return c;
}

export type Config = ReturnType<typeof loadConfig>;
