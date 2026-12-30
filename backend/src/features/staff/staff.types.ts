import type { Role } from '../users/user.types.js';

export interface Volunteer { id: string; email: string; name: string; role: Role; created_at: Date }
