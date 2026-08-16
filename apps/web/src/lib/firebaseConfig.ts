/**
 * Public Firebase Web app config, read from VITE_* env vars (see .env.example).
 * These values identify which Firebase project to talk to — they are not secrets,
 * but still come from the environment rather than being hardcoded so each deploy
 * target can point at its own project without a code change. Mirrors
 * apps/mobile/lib/firebaseConfig.ts exactly, just using Vite's import.meta.env
 * instead of Expo's process.env.
 */
const requiredKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const env = import.meta.env;
const missingKeys = requiredKeys.filter((key) => !env[key]);
if (missingKeys.length > 0) {
  throw new Error(
    `Missing Firebase config env vars: ${missingKeys.join(', ')}. Copy .env.example to .env and fill in your Firebase Web app values.`,
  );
}

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
  appId: env.VITE_FIREBASE_APP_ID as string,
};
