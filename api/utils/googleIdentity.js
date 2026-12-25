import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const projectId = 'mern-estate-83de3';

export async function verifyGoogleIdentity(idToken) {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST || typeof idToken !== 'string' || !idToken || idToken.length > 8192) return null;
  try {
    const app = getApps().find(item => item.name === 'google-signin') || initializeApp({ projectId }, 'google-signin');
    const identity = await getAuth(app).verifyIdToken(idToken);
    if (identity.firebase?.sign_in_provider !== 'google.com' || identity.email_verified !== true || !identity.email) return null;
    return { uid: identity.uid, email: identity.email.toLowerCase(), name: identity.name || '', photo: identity.picture || '' };
  } catch {
    return null;
  }
}
