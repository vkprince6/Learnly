import { deleteApp, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';

// Milestone 9 — creating a Firebase Auth account for a new student, from the
// browser, WITHOUT an Admin SDK / service-account credential / Cloud
// Function, and WITHOUT disturbing the admin's own signed-in session.
//
// THE PROBLEM: calling createUserWithEmailAndPassword() on the app's normal,
// already-signed-in `auth` instance doesn't just create the new account — it
// also SWAPS the current session to it. The admin would be silently signed
// out of their own account and signed in as the student they just created.
//
// THE FIX: a second, fully isolated Firebase App instance (a distinct
// `initializeApp(config, uniqueName)` call), with its own Auth instance that
// has never been signed into anything. Creating the account there still
// signs THAT instance into the new user — but it's a throwaway instance
// nobody reads from, discarded immediately after. The admin's real, primary
// `auth` instance (and everything React has rendered based on it) never
// receives so much as an event from this. This is the standard,
// widely-documented Spark-compatible pattern for exactly this problem — no
// billing plan, no server, no elevated credential of any kind.
let instanceCounter = 0;

/**
 * `emulatorHost`, when provided (e.g. `'http://127.0.0.1:9199'`), connects
 * THIS secondary instance to the local Auth emulator too — critical: a
 * secondary Firebase App instance does not inherit the primary instance's
 * `connectAuthEmulator()` call. Without this, a dev/test session running
 * against the emulator would have this one call silently escape it and hit
 * the real Firebase project's real Auth servers instead — the opposite of
 * what "point the app at the emulator" is supposed to guarantee. Always
 * `undefined` in production, exactly like the primary instance's own
 * `isUsingFirebaseEmulator` gate.
 */
async function withSecondaryAuth<T>(
  firebaseConfig: FirebaseOptions,
  emulatorHost: string | undefined,
  fn: (auth: Auth) => Promise<T>,
): Promise<T> {
  const appName = `learnly-admin-create-${Date.now()}-${instanceCounter++}`;
  const secondaryApp = initializeApp(firebaseConfig, appName);
  try {
    const secondaryAuth = getAuth(secondaryApp);
    if (emulatorHost) {
      connectAuthEmulator(secondaryAuth, emulatorHost, { disableWarnings: true });
    }
    return await fn(secondaryAuth);
  } finally {
    // Best-effort cleanup either way — a failed signOut/deleteApp here
    // affects only this throwaway instance, never the admin's real session.
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}

/**
 * Creates one student's Firebase Auth account with an admin-chosen temporary
 * password (the "single student creation" flow — the admin types this
 * password directly into the form; it is never sent anywhere but this one
 * Firebase Auth API call, never persisted to Firestore, never logged).
 *
 * `emulatorHost` must be passed whenever the calling app is itself running
 * against the emulator (its own `isUsingFirebaseEmulator` flag) — see
 * withSecondaryAuth's own doc comment for why this can't be inferred
 * automatically from the primary instance.
 */
export async function createStudentAuthAccount(
  firebaseConfig: FirebaseOptions,
  email: string,
  password: string,
  emulatorHost?: string,
): Promise<{ uid: string }> {
  return withSecondaryAuth(firebaseConfig, emulatorHost, async (secondaryAuth) => {
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    const uid = credential.user.uid;
    await firebaseSignOut(secondaryAuth).catch(() => undefined);
    return { uid };
  });
}

const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';

/** Never shown to the admin, never stored anywhere, never logged — exists
 * only to satisfy Firebase Auth's create-account API before the student
 * immediately receives a real password-reset email and sets their own. Uses
 * the Web Crypto API (`crypto.getRandomValues`), not `Math.random()`. */
function generateDiscardedPassword(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join('');
}

/**
 * Bulk-import variant: creates the account with a random, immediately
 * discarded password, then emails the student a real Firebase password-reset
 * link so THEY set their own password — nobody (not the admin, not Learnly's
 * own storage) ever knows or holds the account's real password at any point.
 * `primaryAuth` is the ADMIN's own already-signed-in Auth instance — safe to
 * reuse directly here since `sendPasswordResetEmail` is a stateless API call
 * that never changes which account is currently signed in.
 */
export async function createStudentAuthAccountWithResetEmail(
  firebaseConfig: FirebaseOptions,
  primaryAuth: Auth,
  email: string,
  emulatorHost?: string,
): Promise<{ uid: string }> {
  const { uid } = await createStudentAuthAccount(firebaseConfig, email, generateDiscardedPassword(), emulatorHost);
  await sendPasswordResetEmail(primaryAuth, email);
  return { uid };
}
