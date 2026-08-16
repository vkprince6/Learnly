// Web Firebase init. Metro picks this file automatically for the web platform,
// based on the `.web.ts` suffix — getReactNativePersistence's import path doesn't
// resolve under the web bundle, so native and web init are kept in separate files
// rather than branched at runtime inside one file.
import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// browserLocalPersistence is already the JS SDK's default on web; set explicitly so
// the intent isn't dependent on that default staying the same.
setPersistence(auth, browserLocalPersistence).catch(() => undefined);

export const db = getFirestore(app);

// Dev-only opt-in: point at local Firebase emulators instead of the real project.
// Never touches production — off unless this exact env var is set to 'true'.
export const isUsingFirebaseEmulator = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
if (isUsingFirebaseEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8180);
}
