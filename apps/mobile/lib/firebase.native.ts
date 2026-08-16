// Native (iOS/Android) Firebase init. Metro picks this file automatically for
// native platforms over firebase.web.ts, based on the `.native.ts` suffix.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, initializeAuth } from 'firebase/auth';
// @ts-expect-error — getReactNativePersistence exists in the firebase/auth React Native
// runtime bundle but is missing from the package's public type defs (known upstream gap,
// firebase-js-sdk#7584 / #7615).
import { getReactNativePersistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);

// Dev-only opt-in: point at local Firebase emulators instead of the real project.
// Never touches production — off unless this exact env var is set to 'true'.
export const isUsingFirebaseEmulator = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
if (isUsingFirebaseEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8180);
}
