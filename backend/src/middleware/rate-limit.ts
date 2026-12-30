import { rateLimit } from 'express-rate-limit';
import { ApiError, sendError } from '../shared/errors.js';

// Requests per minute per IP. Each call creates its own counter.
export const limit = (n: number) => rateLimit({
  windowMs: 60_000, limit: n, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (req, res) => sendError(res, new ApiError(429, 'UNKNOWN_ERROR', 'Too many requests. Please wait a minute.')),
});
