import express, { type RequestHandler } from 'express';
import { badRequest } from '../shared/errors.js';

const parse = express.json({ type: () => true, limit: '1mb' });

export const jsonBody: RequestHandler = (req, res, next) =>
  parse(req, res, (err?: unknown) => {
    const b = req.body;
    if (err || typeof b !== 'object' || b === null || Array.isArray(b)) return next(badRequest('Invalid request body.'));
    next();
  });
