// Initializes the Firebase Admin SDK exactly once, as a side effect of import.
// Every function module imports this first. The Admin SDK auto-discovers
// credentials (Cloud Functions runtime service account in production; the
// FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST env vars the Firebase
// Emulator Suite sets automatically when running locally) — no credentials are
// ever hardcoded here.
import { getApps, initializeApp } from 'firebase-admin/app';

if (getApps().length === 0) {
  initializeApp();
}
