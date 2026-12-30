import type { Deps } from '../../shared/deps.js';
import type { Registration } from './registration.types.js';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { ApiError, badRequest, invalidState, notFound, validation } from '../../shared/errors.js';
import * as shared from '../../shared/validation.js';
import * as rules from './registration.validation.js';
import { publicReg } from './registration.mapper.js';

const clamp = (s: string, def: number, min: number, max: number) => (/^[+-]?\d+$/.test(s) ? Math.min(max, Math.max(min, Number(s))) : def);

export function registrationsController({ cfg, repos, storage }: Deps) {
  const found = (reg: Registration | null) => {
    if (!reg) throw notFound('Registration not found.');
    return publicReg(reg);
  };
  const removeScreenshot = async (key: string) => {
    await storage.remove(key).catch((err: Error) => console.warn(JSON.stringify({ level: 'WARN', msg: 'delete screenshot', key, err: err.message })));
    await repos.uploads.deleteUpload(key).catch(() => {});
  };

  return {
    async create(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      if (!ev.registration_open) throw new ApiError(403, 'REGISTRATION_CLOSED', 'Registration is closed.');

      const input = shared.fields(req.body, {
        name: 'string', reg_number: 'string', phone: 'string', stay_type: 'string',
        transaction_id: 'string', referral: 'string', payment_s3_key: 'string',
      });
      const errs: Record<string, string> = {};
      const name = input.name.trim();
      const regNumber = rules.normalizeRegNumber(input.reg_number);
      const phone = rules.normalizePhone(input.phone);
      const transactionId = input.transaction_id.trim();
      const referral = input.referral.trim();
      const key = input.payment_s3_key;

      if (rules.nameError(name)) errs.name = rules.nameError(name);
      if (!regNumber) errs.reg_number = 'Enter your registration number.';
      else if (!rules.REG_NUMBER.test(regNumber)) errs.reg_number = 'Use the format 23BCE10123.';
      if (!phone) errs.phone = 'Enter your phone number.';
      else if (!rules.PHONE.test(phone)) errs.phone = 'Enter a 10-digit mobile number.';
      if (!['HOSTELLER', 'DAY_SCHOLAR'].includes(input.stay_type)) errs.stay_type = 'Select hosteller or day scholar.';
      if (!transactionId) errs.transaction_id = 'Enter the UPI transaction ID.';
      else if (Buffer.byteLength(transactionId) < 6 || Buffer.byteLength(transactionId) > 40) {
        errs.transaction_id = 'Use the alphanumeric ID from your UPI app (6–40 characters).';
      }
      if (shared.charCount(referral) > 50) errs.referral = 'Referral code is too long (max 50 characters).';

      // The screenshot must belong to this user and really be in the bucket.
      if (!key || !(await repos.uploads.uploadOwnedBy(key, req.user.id))) {
        errs.payment_s3_key = 'Upload your payment screenshot.';
      } else {
        const file = await storage.head(key).catch(() => null);
        if (!file) errs.payment_s3_key = "We couldn't find your screenshot. Please upload it again.";
        else if (!((file.size ?? Infinity) <= cfg.maxUploadBytes) || !['image/jpeg', 'image/png'].includes(file.contentType ?? '')) {
          errs.payment_s3_key = 'Screenshot must be a JPG or PNG under 5 MB.';
        }
      }
      if (Object.keys(errs).length) throw validation(errs);

      const { created, oldKey } = await repos.registrations.submitRegistration({
        userId: req.user.id, eventId: ev.id, email: req.user.email, stayType: input.stay_type,
        name, regNumber, phone, transactionId, referral, key,
      });
      if (oldKey && oldKey !== created.payment_s3_key) await removeScreenshot(oldKey);
      res.status(201).json(publicReg(created));
    },

    async mine(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      const reg = await repos.registrations.regByUser(req.user.id, ev.id);
      if (!reg) throw notFound('No registration yet.');
      res.json(publicReg(reg));
    },

    async list(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      const status = shared.query(req, 'status');
      if (!['', 'ALL', 'PENDING', 'APPROVED', 'REJECTED'].includes(status)) throw validation({ status: 'Unknown status.' });
      const checked = shared.query(req, 'checked_in');
      const page = clamp(shared.query(req, 'page'), 1, 1, 1_000_000);
      const pageSize = clamp(shared.query(req, 'page_size'), 20, 1, 100);
      const all = await repos.registrations.listRegistrations({
        eventId: ev.id,
        status: status === 'ALL' ? '' : status,
        checkedIn: checked === 'true' ? true : checked === 'false' ? false : undefined,
        search: shared.query(req, 'search').trim(),
      });
      const items = all.slice((page - 1) * pageSize, page * pageSize).map(publicReg);
      res.json({ items, total: all.length, page, page_size: pageSize });
    },

    get: async (req: Request, res: Response) => res.json(found(await repos.registrations.regById(shared.pathId(req)))),
    approve: async (req: Request, res: Response) => res.json(found(await repos.registrations.approve(shared.pathId(req), randomBytes(24).toString('hex')))),

    async reject(req: Request, res: Response) {
      const id = shared.pathId(req);
      const reason = shared.fields(req.body, { reason: 'string' }).reason.trim();
      if (!reason) throw badRequest('Give a reason for rejecting.');
      if (shared.charCount(reason) > 300) throw badRequest('Reason is too long (max 300 characters).');
      const reg = await repos.registrations.reject(id, reason);
      if (!reg && (await repos.registrations.regById(id))) throw invalidState("Can't reject: this student has already checked in.");
      res.json(found(reg));
    },

    async remove(req: Request, res: Response) {
      const row = await repos.registrations.deleteRegistration(shared.pathId(req));
      if (!row) throw notFound('Registration not found.');
      await removeScreenshot(row.payment_s3_key);
      res.status(204).end();
    },

    async bulkApprove(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      const approved = await repos.registrations.bulkApprove(ev.id);
      console.log(JSON.stringify({ level: 'INFO', msg: 'registrations.bulk_approve', event_id: ev.id, count: approved, admin: req.user.email }));
      res.json({ approved });
    },
  };
}
