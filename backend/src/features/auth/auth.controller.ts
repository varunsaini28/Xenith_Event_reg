import type { Deps } from '../../shared/deps.js';
import type { Request, Response } from 'express';
import { ApiError, unauthorized } from '../../shared/errors.js';
import { fields, isCollegeEmail } from '../../shared/validation.js';
import { publicUser } from '../users/user.types.js';
import { nameFromEmail } from '../users/user.utils.js';

export function authController({ cfg, repos, sessions, verifyFirebase }: Deps) {
  async function identify(token: string) {
    if (!token) throw unauthorized('Missing sign-in token.');
    if (token.startsWith('demo:')) {
      if (!cfg.allowDemoAuth) throw unauthorized('Invalid sign-in token.');
      const email = token.slice(5).trim().toLowerCase();
      return { uid: '', email, name: nameFromEmail(email), picture: '' };
    }
    if (!verifyFirebase) throw unauthorized('Google sign-in is not configured on the server.');
    let id;
    try {
      id = await verifyFirebase(token);
    } catch (err) {
      console.warn(JSON.stringify({ level: 'WARN', msg: 'firebase token rejected', err: (err as Error).message }));
      throw unauthorized("Couldn't verify your Google sign-in. Please try again.");
    }
    if (!id.emailVerified) throw unauthorized("Your Google email isn't verified.");
    return { ...id, name: id.name || nameFromEmail(id.email) };
  }

  return {
    async login(req: Request, res: Response) {
      const { id_token } = fields(req.body, { id_token: 'string' });
      const id = await identify(id_token.trim());
      if (!isCollegeEmail(id.email, cfg.collegeDomain)) {
        throw new ApiError(403, 'INVALID_DOMAIN', `Please sign in with your @${cfg.collegeDomain} Google account.`);
      }
      const user = await repos.users.upsertLogin(id.email, id.name, id.picture, id.uid, cfg.bootstrapAdmins.includes(id.email));
      res.json({ token: sessions.issue(user.id), user: publicUser(user) });
    },
    me: (req: Request, res: Response) => res.json(publicUser(req.user)),
    logout: (req: Request, res: Response) => res.status(204).end(), // stateless JWT: the client discards it
  };
}
