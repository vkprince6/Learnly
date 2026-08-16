import { sendPasswordResetEmail, type Auth, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, type Firestore } from 'firebase/firestore';

export type LearnlyUser = {
  uid: string;
  name: string;
  email: string;
  /** Milestone 9 — optional, display/profile only, never part of any
   * authorization decision. Existing accounts created before this field
   * existed simply don't have it; always treat "missing" the same as
   * "not provided," never assume it's present. */
  phone?: string;
  role: 'admin' | 'student';
  isActive: boolean;
  mustChangePassword: boolean;
};

export type AuthResult = { ok: true } | { ok: false; message: string };

/** Maps Firebase Auth error codes to messages safe to show a student/admin. */
export function mapAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact your administrator.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/requires-recent-login':
      return 'Please sign in again to change your password.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 6 characters).';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is currently unavailable. Contact your administrator.';
    case 'auth/internal-error':
      return 'Something went wrong. Please try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

/** Minimum non-empty "looks like an email" check — intentionally simple, per
 * project convention (real validity is Firebase's problem, not ours to
 * over-engineer). Used for both login and password-reset client-side checks. */
export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export type PasswordResetResult = { ok: boolean; message: string };

const PASSWORD_RESET_GENERIC_SUCCESS =
  "If an account exists for this email, we've sent a password reset link.";

/**
 * Requests a Firebase Auth password-reset email — the same generic success
 * message is shown whether or not an account actually exists for the given
 * email, so this can never be used to enumerate real accounts. Only a
 * genuine transient failure (network / rate-limit) is surfaced distinctly;
 * every other Firebase-side error (including auth/user-not-found) is
 * deliberately folded into the same success response.
 */
export async function requestPasswordReset(auth: Auth, email: string): Promise<PasswordResetResult> {
  const normalizedEmail = email.trim();
  if (!normalizedEmail) {
    return { ok: false, message: 'Enter your email address first.' };
  }
  if (!isValidEmailFormat(normalizedEmail)) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  try {
    await sendPasswordResetEmail(auth, normalizedEmail);
  } catch (error) {
    const code = (error as { code?: string })?.code ?? '';
    if (code === 'auth/network-request-failed' || code === 'auth/too-many-requests') {
      return { ok: false, message: mapAuthError(code) };
    }
    // Any other error — including auth/user-not-found — intentionally falls
    // through to the generic success message below.
  }
  return { ok: true, message: PASSWORD_RESET_GENERIC_SUCCESS };
}

/** Reads the users/{uid} Firestore doc that carries role/status alongside the Auth account. */
export async function loadUserProfile(db: Firestore, firebaseUser: FirebaseUser): Promise<LearnlyUser | null> {
  const snapshot = await getDoc(doc(db, 'users', firebaseUser.uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as Omit<LearnlyUser, 'uid'>;
  return { uid: firebaseUser.uid, ...data };
}
