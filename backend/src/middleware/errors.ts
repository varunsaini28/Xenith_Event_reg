import type { ErrorRequestHandler, Express, RequestHandler } from 'express';
import { ApiError, notFound, sendError } from '../shared/errors.js';

export const unknownRoute = (app: Express): RequestHandler => (req, res) => {
  const known = app.router.stack.some((layer) => layer.route && (layer as unknown as { match(path: string): boolean }).match(req.path));
  sendError(res, known ? new ApiError(405, 'NOT_FOUND', 'Method not allowed.') : notFound());
};

export const onError: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ApiError) return sendError(res, err);
  // All connections busy: tell the scanner to retry instead of reporting a bad ticket.
  if (/timeout exceeded when trying to connect/.test(err.message)) {
    res.set('Retry-After', '1');
    return sendError(res, new ApiError(503, 'UNKNOWN_ERROR', 'Server is busy. Please try again.'));
  }
  console.error(JSON.stringify({ level: 'ERROR', msg: 'unhandled error', err: err.stack ?? String(err), method: req.method, path: req.path }));
  sendError(res, new ApiError(500, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.'));
};
