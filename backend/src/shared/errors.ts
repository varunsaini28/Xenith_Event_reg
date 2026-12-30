import type { Response } from 'express';
// Error codes must match lib/errors.ts in the frontend.
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

export const unauthorized = (msg: string) => new ApiError(401, 'UNAUTHORIZED', msg);
export const notFound = (msg = 'Not found.') => new ApiError(404, 'NOT_FOUND', msg);
export const badRequest = (msg: string) => new ApiError(400, 'VALIDATION_ERROR', msg);
export const validation = (fields: Record<string, string>) => new ApiError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', fields);
export const invalidState = (msg: string) => new ApiError(409, 'INVALID_STATE', msg);

export function sendError(res: Response, e: ApiError): void {
  const error: { code: string; message: string; details?: unknown } = { code: e.code, message: e.message };
  if (e.details !== undefined) error.details = e.details;
  res.status(e.status).json({ error });
}
