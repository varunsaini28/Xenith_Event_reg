import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

// Security headers plus one JSON access-log line per request.
export const requestContext: RequestHandler = (req, res, next) => {
  const start = Date.now();
  const id = randomUUID();
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Powered-By': 'Xenith-Ultra',
  });
  res.on('finish', () => {
    if (req.path === '/healthz') return;
    console.log(JSON.stringify({ level: 'INFO', msg: 'request', method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - start, id }));
  });
  next();
};
