import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { firebaseConfig } from './firebaseConfig';

// Cloud Functions region must match functions/src/**/*.ts's `{ region: 'asia-south1' }` —
// co-located with the live Firestore database (see functions/README context in the
// Milestone 5 report). A mismatched region silently 404s every callable.
const FUNCTIONS_REGION = 'asia-south1';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// browserLocalPersistence is already the JS SDK's default on web; set explicitly so
// the intent isn't dependent on that default staying the same.
setPersistence(auth, browserLocalPersistence).catch(() => undefined);

export const db = getFirestore(app);
export const functions = getFunctions(app, FUNCTIONS_REGION);

// Dev-only opt-in: point at local Firebase emulators instead of the real project.
// Never touches production — off unless this exact env var is set to 'true'.
export const isUsingFirebaseEmulator = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';
if (isUsingFirebaseEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8180);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}
