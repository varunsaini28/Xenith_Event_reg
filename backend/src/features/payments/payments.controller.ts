import type { Deps } from '../../shared/deps.js';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { badRequest, notFound } from '../../shared/errors.js';
import { fields, pathId } from '../../shared/validation.js';

export function paymentsController({ cfg, repos, storage }: Deps) {
  return {
    async uploadUrl(req: Request, res: Response) {
      const { content_type, size } = fields(req.body, { file_name: 'string', content_type: 'string', size: 'integer' });
      if (!['image/jpeg', 'image/png'].includes(content_type)) throw badRequest('Only JPG or PNG images are allowed.');
      if (size <= 0 || size > cfg.maxUploadBytes) throw badRequest('File must be under 5 MB.');
      const ev = await repos.events.currentEvent();
      if (!ev) throw new Error('no event');
      const ext = content_type === 'image/png' ? 'png' : 'jpg';
      const key = `payments/${ev.id}/${req.user.id}/${randomBytes(8).toString('hex')}.${ext}`;
      const upload_url = await storage.presignPut(key);
      await repos.uploads.recordUpload(key, req.user.id, content_type, size);
      res.json({ upload_url, key, expires_in: cfg.uploadUrlTtl });
    },

    async viewUrl(req: Request, res: Response) {
      const reg = await repos.registrations.regById(pathId(req));
      if (!reg) throw notFound('Registration not found.');
      res.json({ url: await storage.presignGet(reg.payment_s3_key, cfg.viewUrlTtl), expires_in: cfg.viewUrlTtl });
    },
  };
}
