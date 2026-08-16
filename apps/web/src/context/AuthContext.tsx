import { useQueryClient } from '@tanstack/react-query';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as firebaseSignOut, updatePassword } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import React, { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { loadUserProfile, logAuthDiagnostic, mapAuthError, type AuthResult, type LearnlyUser } from '@workspace/shared';
import { auth, db, isUsingFirebaseEmulator } from '@/lib/firebase';

// Development-only diagnostic logging around the sign-in flow (see
// @workspace/shared's authDiagnostics.ts) — gated on Vite's import.meta.env.DEV,
// so it never runs in a production build. Purely additive: no behavior,
// control flow, or security check below is changed by these calls. Never
// logs passwords, ID tokens, or API keys — only projectId, emulator mode,
// error codes, safe profile fields, and the boolean admin claim result.
const DIAGNOSTICS_ENABLED = import.meta.env.DEV;

/**
 * Shared auth context for the whole web app — Admin Web and, as of Milestone
 * 7, Student Web too. The security-critical check anywhere admin-only UI or
 * routes are gated is `isAdmin`, derived ONLY from the Firebase ID token's
 * `admin` custom claim — never from `profile.role`, which is a client-readable
 * Firestore field an attacker could never actually forge (rules prevent
 * writing it — see firestore.rules) but which this app still deliberately
 * avoids trusting for authorization, to keep exactly one source of truth for
 * "is this user allowed to act as an admin": the same custom claim every
 * Firestore rule and Cloud Function checks server-side. `profile` is read for
 * display (name/email) and for the isActive/mustChangePassword checks.
 *
 * `signIn` itself no longer rejects a non-admin account (Milestone 6 did —
 * this was an admin-only app then). It now only verifies Firebase Auth +
 * profile existence + isActive, exactly like apps/mobile's sign-in. Routing
 * a signed-in user to Admin Web vs. Student Web is the caller's job (see
 * routes/LoginPage.tsx's post-sign-in redirect and components/AuthGate.tsx's
 * `allow` prop) — `isAdmin` here is a fact about the account, not a gate.
 */
type AuthContextValue = {
  isLoading: boolean;
  user: LearnlyUser | null;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  /** Milestone 9 — mirrors apps/mobile's LearnlyContext.changePassword()
   * exactly: updates the Firebase Auth password, then clears
   * mustChangePassword on the Firestore profile. Used by the new forced
   * password-change screen (routes/ChangePasswordPage.tsx). */
  changePassword: (newPassword: string) => Promise<AuthResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<LearnlyUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setIsAdmin(false);
        setIsLoading(false);
        // Milestone 11 (P2-05) — covers every sign-out path, not just the
        // explicit signOut() below: this fires just as much after the
        // deactivated-profile auto-signout a few lines down (which itself
        // triggers a fresh onAuthStateChanged event with firebaseUser: null)
        // as after a manual "Sign out" click. Every cache key already embeds
        // the relevant uid (see queryKeys.ts), so this was never a real
        // cross-user data leak — this is defense-in-depth plus avoiding any
        // stale-content flash if a different account signs in on the same tab.
        queryClient.clear();
        return;
      }
      try {
        const [profile, tokenResult] = await Promise.all([
          loadUserProfile(db, firebaseUser),
          firebaseUser.getIdTokenResult(),
        ]);
        // Milestone 7 — this path now also serves Student Web's persisted
        // sessions (previously only ever reached by admins, whose isActive
        // status the route guard alone re-checked). A profile missing or
        // deactivated since the token was issued must never resolve to a
        // usable session, the same rule signIn() already enforces on the
        // explicit-login path — sign out rather than leaving a half-valid
        // `user` in state for either role.
        if (!profile || !profile.isActive) {
          await firebaseSignOut(auth);
          setUser(null);
          setIsAdmin(false);
          return;
        }
        setUser(profile);
        setIsAdmin(tokenResult.claims.admin === true);
      } catch {
        setUser(null);
        setIsAdmin(false);
      } finally {
        setIsLoading(false);
      }
    });
    return unsubscribe;
  }, [queryClient]);

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'AUTH_ATTEMPT', {
      projectId: auth.app.options.projectId,
      emulator: isUsingFirebaseEmulator,
    });
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'AUTH_SUCCESS', { uid: credential.user.uid });

      // Force-refresh so a claim granted moments ago (e.g. via grantAdminClaim)
      // is picked up immediately, instead of waiting for the token's normal
      // ~1hr refresh cycle.
      const tokenResult = await credential.user.getIdTokenResult(true);
      const profile = await loadUserProfile(db, credential.user);
      logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'PROFILE_LOOKUP', {
        uid: credential.user.uid,
        exists: !!profile,
        isActive: profile?.isActive ?? null,
      });

      if (!profile) {
        logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'PROFILE_MISSING', { uid: credential.user.uid });
        await firebaseSignOut(auth);
        return { ok: false, message: 'Your account is missing profile data. Contact your administrator.' };
      }
      if (!profile.isActive) {
        logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'PROFILE_INACTIVE', { uid: profile.uid, isActive: profile.isActive });
        await firebaseSignOut(auth);
        // Deliberately worded differently from mapAuthError's auth/user-disabled
        // message — these are two distinct failure causes (Firebase Auth account
        // vs. Firestore profile status) and must never read as the same thing.
        return { ok: false, message: 'Your Learnly account has been deactivated. Contact your administrator.' };
      }

      // Milestone 7: no longer a pass/fail gate — every active profile signs
      // in successfully now, admin or student. `admin` is recorded as a fact
      // about the account (LoginPage's redirect and AuthGate's `allow` prop
      // are what actually decide where each account is allowed to go).
      const isClaimAdmin = tokenResult.claims.admin === true;
      // Never log tokenResult.token itself — only the derived boolean.
      logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'ADMIN_CLAIM_CHECK', { uid: profile.uid, admin: isClaimAdmin });

      setUser(profile);
      setIsAdmin(isClaimAdmin);
      return { ok: true };
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'AUTH_FAILURE', { code });
      return { ok: false, message: mapAuthError(code) };
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setIsAdmin(false);
  };

  const changePassword = async (newPassword: string): Promise<AuthResult> => {
    if (!auth.currentUser || !user) {
      return { ok: false, message: 'Please sign in again to change your password.' };
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
      await updateDoc(doc(db, 'users', user.uid), { mustChangePassword: false, updatedAt: serverTimestamp() });
      setUser({ ...user, mustChangePassword: false });
      return { ok: true };
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      return { ok: false, message: mapAuthError(code) };
    }
  };

  const value = useMemo(
    () => ({ isLoading, user, isAdmin, signIn, signOut, changePassword }),
    [isLoading, user, isAdmin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
