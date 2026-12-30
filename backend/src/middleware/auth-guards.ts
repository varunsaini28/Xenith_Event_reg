import type { RequestHandler } from 'express';
import type { Role } from '../features/users/user.types.js';
import { ttlCache } from '../shared/cache.js';
import type { Deps } from '../shared/deps.js';
import { ApiError, unauthorized } from '../shared/errors.js';

// Who may call a route: signedIn, student, staff (door volunteers) or admin.
export function authGuards({ repos, sessions }: Deps) {
  // Door staff send bursts of requests: remember their user row for 5 s on the scan routes only.
  const staffCache = ttlCache(5000, (id) => repos.users.userById(id));
  const authWith = (loadUser: Deps['repos']['users']['userById']): RequestHandler => async (req, res, next) => {
    res.set({ 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0', Pragma: 'no-cache' });
    const header = req.get('authorization') ?? '';
    if (!header.startsWith('Bearer ') || header.length === 7) throw unauthorized('Please sign in.');
    let userId;
    try {
      userId = sessions.parse(header.slice(7));
    } catch {
      throw unauthorized('Your session has expired. Please sign in again.');
    }
    const user = await loadUser(userId);
    if (!user) throw unauthorized('Your session has expired. Please sign in again.');
    req.user = user;
    next();
  };
  // Every other route loads the user each time, so a role change applies immediately.
  const authenticate = authWith(repos.users.userById);
  const role = (...roles: Role[]): RequestHandler => (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new ApiError(403, 'FORBIDDEN', "You don't have access to this.");
    next();
  };
  const signedIn = [authenticate];
  const student = [authenticate, role('student', 'admin')];
  const staff = [authWith((id) => staffCache.get(id)), role('volunteer', 'admin')];
  const admin = [authenticate, role('admin')];

  return { signedIn, student, staff, admin, forgetStaff: () => staffCache.clear() };
}

export type Guards = ReturnType<typeof authGuards>;
