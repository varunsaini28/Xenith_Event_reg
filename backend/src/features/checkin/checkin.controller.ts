import { ttlCache } from '../../shared/cache.js';
import type { Deps } from '../../shared/deps.js';
import type { Request, Response } from 'express';
import QRCode from 'qrcode';
import { ApiError, notFound } from '../../shared/errors.js';
import { fields } from '../../shared/validation.js';
import { publicReg } from '../registrations/registration.mapper.js';

const invalidQr = () => new ApiError(404, 'INVALID_QR', 'Invalid QR code.');

export function checkinController({ repos }: Deps) {
  // Many scanners polling the counter cost at most one COUNT query per second.
  const counts = ttlCache(1000, async () => {
    const ev = (await repos.events.currentEvent())!;
    const { checked_in, approved } = await repos.reports.adminStats(ev.id);
    return { checked_in, approved };
  });

  return {
    async mine(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      const reg = await repos.registrations.regByUser(req.user.id, ev.id);
      if (!reg) throw notFound('No registration yet.');
      if (reg.status !== 'APPROVED' || !reg.qr_token) throw new ApiError(403, 'NOT_APPROVED', "Your QR appears once you're approved.");
      const image = await QRCode.toDataURL(reg.qr_token, { errorCorrectionLevel: 'M', width: 512 });
      res.json({ qr_token: reg.qr_token, image });
    },

    async scan(req: Request, res: Response) {
      const token = fields(req.body, { qr_token: 'string' }).qr_token.trim();
      if (!token || Buffer.byteLength(token) > 200) throw invalidQr();
      const checked = await repos.checkin.checkIn(token);
      if (checked) return res.json({ registration: publicReg(checked), checked_in_at: checked.checked_in_at });

      const reg = await repos.checkin.regByToken(token);
      if (!reg) throw invalidQr();
      if (reg.status !== 'APPROVED') {
        throw new ApiError(409, 'NOT_APPROVED', 'This registration is not approved.', { registration: publicReg(reg) });
      }
      throw new ApiError(409, 'ALREADY_CHECKED_IN', 'Already checked in.', { registration: publicReg(reg), checked_in_at: reg.checked_in_at });
    },

    async stats(req: Request, res: Response) {
      res.json(await counts.get('current'));
    },
  };
}
