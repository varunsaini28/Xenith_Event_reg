import type { User } from '../features/users/user.types.js';

declare global {
  namespace Express {
    interface Request { user: User }
  }
}
