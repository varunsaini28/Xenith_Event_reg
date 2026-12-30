export type Role = 'student' | 'volunteer' | 'admin';

export interface User { id: string; email: string; name: string; role: Role; photo_url?: string | null }

export const publicUser = (u: User) => {
  const { photo_url, ...rest } = u;
  return photo_url === null ? rest : u;
};
