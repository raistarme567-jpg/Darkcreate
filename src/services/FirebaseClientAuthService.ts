import {
  deleteApp,
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from 'firebase/app';
import {
  FacebookAuthProvider,
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  TwitterAuthProvider,
  type Auth,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import type { FirebaseWebConfig } from './ConnectorCodecService';

const FIREBASE_APP_NAME = 'dark_create_connector_auth';

let cachedSignature = '';
let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getConfigSignature(config: FirebaseWebConfig): string {
  return [
    config.apiKey,
    config.authDomain,
    config.projectId || '',
    config.storageBucket || '',
    config.messagingSenderId || '',
    config.appId || '',
    config.measurementId || '',
    config.databaseURL || '',
  ].join('|');
}

function toFirebaseOptions(config: FirebaseWebConfig): FirebaseOptions {
  const options: FirebaseOptions = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
  };
  if (config.projectId) options.projectId = config.projectId;
  if (config.storageBucket) options.storageBucket = config.storageBucket;
  if (config.messagingSenderId) options.messagingSenderId = config.messagingSenderId;
  if (config.appId) options.appId = config.appId;
  if (config.measurementId) options.measurementId = config.measurementId;
  if (config.databaseURL) options.databaseURL = config.databaseURL;
  return options;
}

export async function getOrInitConnectorFirebaseApp(
  config: FirebaseWebConfig
): Promise<FirebaseApp> {
  const sig = getConfigSignature(config);
  if (cachedApp && cachedSignature === sig) {
    return cachedApp;
  }

  const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME);
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // Safe fallback if already torn down
    }
    cachedApp = null;
    cachedAuth = null;
  }

  cachedApp = initializeApp(toFirebaseOptions(config), FIREBASE_APP_NAME);
  cachedAuth = getAuth(cachedApp);
  cachedSignature = sig;
  return cachedApp;
}

export async function getOrInitConnectorFirebaseAuth(
  config: FirebaseWebConfig
): Promise<Auth> {
  const app = await getOrInitConnectorFirebaseApp(config);
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

export function getActiveConnectorFirebaseApp(): FirebaseApp | null {
  return cachedApp;
}

export function getActiveConnectorFirebaseUser(): User | null {
  return cachedAuth?.currentUser ?? null;
}

export function subscribeConnectorFirebaseAuth(
  callback: (user: User | null) => void
): Unsubscribe | null {
  if (!cachedAuth) return null;
  return onAuthStateChanged(cachedAuth, callback);
}

export interface FirebaseSignInUserResult {
  name: string;
  email: string;
  avatarUrl?: string;
  uid: string;
}

export async function signInWithConnectorFirebaseProvider(
  config: FirebaseWebConfig,
  providerId: 'google' | 'facebook' | 'twitter' | 'github'
): Promise<FirebaseSignInUserResult> {
  const auth = await getOrInitConnectorFirebaseAuth(config);

  let provider;
  if (providerId === 'google') {
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ prompt: 'select_account' });
    provider = google;
  } else if (providerId === 'facebook') {
    provider = new FacebookAuthProvider();
  } else if (providerId === 'twitter') {
    provider = new TwitterAuthProvider();
  } else {
    provider = new GithubAuthProvider();
  }

  const cred = await signInWithPopup(auth, provider);
  const user = cred.user;
  const email = user.email || '';
  const displayName =
    user.displayName?.trim() || (email ? email.split('@')[0] : '') || 'Verified Creator';

  return {
    name: displayName,
    email,
    avatarUrl: user.photoURL || undefined,
    uid: user.uid,
  };
}

export async function signOutConnectorFirebase(): Promise<void> {
  if (!cachedAuth) return;
  try {
    await signOut(cachedAuth);
  } catch {
    // Ignore signOut failure on stale instance
  }
}

export async function resetConnectorFirebaseInstances(): Promise<void> {
  const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME);
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // Ignore cleanup error
    }
  }
  cachedApp = null;
  cachedAuth = null;
  cachedSignature = '';
}
