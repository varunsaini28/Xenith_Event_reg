import jwt from 'jsonwebtoken';

const ISSUER = 'xenith-api';

// The API's own session token, issued after Firebase sign-in.
export function sessions(secret: string, ttlSeconds: number) {
  return {
    issue: (userId: string) => jwt.sign({}, secret, { algorithm: 'HS256', subject: userId, issuer: ISSUER, expiresIn: ttlSeconds }),
    parse(token: string): string {
      const c = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER }) as jwt.JwtPayload;
      if (!c.sub || !c.exp) throw new Error('invalid session');
      return c.sub;
    },
  };
}

export type Sessions = ReturnType<typeof sessions>;
