// Firebase verifies the Google sign-in; the API then issues its own session JWT (as before).
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface Identity { uid: string; email: string; emailVerified: boolean; name: string; picture: string }

// Verifying ID tokens needs only the project id, no service-account key.
export function firebaseVerifier(projectId: string) {
  if (!projectId) return null;
  const app = getApps()[0] ?? initializeApp({ projectId });
  return async (idToken: string): Promise<Identity> => {
    const t = await getAuth(app).verifyIdToken(idToken);
    if (t.firebase?.sign_in_provider !== 'google.com') throw new Error('only Google sign-in is allowed');
    if (!t.email) throw new Error('token has no email');
    return { uid: t.uid, email: t.email.toLowerCase(), emailVerified: t.email_verified === true, name: t.name ?? '', picture: t.picture ?? '' };
  };
}
