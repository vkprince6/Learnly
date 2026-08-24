import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
} from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import React, { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { loadUserProfile, logAuthDiagnostic, mapAuthError, type AuthResult, type LearnlyUser } from '@workspace/shared';
import { auth, db, isUsingFirebaseEmulator } from '@/lib/firebase';

// Development-only diagnostic logging around the sign-in flow (see
// @workspace/shared's authDiagnostics.ts) — gated on Expo's __DEV__, so it
// never runs in a production build. Purely additive: no behavior, control
// flow, or security check below is changed by these calls. Never logs
// passwords, ID tokens, or API keys — only projectId, emulator mode, error
// codes, and safe profile fields.
const DIAGNOSTICS_ENABLED = __DEV__;

// LearnlyUser/AuthResult/mapAuthError/loadUserProfile moved into @workspace/shared
// (Milestone 5) so the future web app's auth context can reuse them exactly —
// re-exported here so any existing `@/context/LearnlyContext` type import keeps working.
export type { LearnlyUser, AuthResult };

type ProgressState = Record<string, { completed: string[]; lastSessionId: string }>;

// Fix (Phase 3, mobile stabilization) — this key was previously a single global
// constant, not scoped to any user. On a shared device, a second student signing
// in would see (and could overwrite) the first student's locally-stored
// progress, since both accounts read/wrote the exact same AsyncStorage key.
// Scoping by uid is the minimal fix consistent with the existing AsyncStorage
// architecture — this does not migrate progress to Firestore.
const PROGRESS_KEY_PREFIX = 'learnly-progress-v1';
const progressKeyFor = (uid: string) => `${PROGRESS_KEY_PREFIX}:${uid}`;

type LearnlyContextValue = {
  user: LearnlyUser | null;
  progress: ProgressState;
  isHydrated: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<AuthResult>;
  /** Caller supplies the course's published-session count (from its own Firestore query) — this context no longer owns course data. */
  getCourseProgress: (courseId: string, totalSessions: number) => number;
  getCompletedCount: (courseId: string) => number;
  /** Returns the raw stored session id, or undefined if none tracked yet — caller resolves it against its own fetched sessions list. */
  getLastSessionId: (courseId: string) => string | undefined;
  markSessionComplete: (courseId: string, sessionId: string) => Promise<void>;
  setLastSession: (courseId: string, sessionId: string) => Promise<void>;
};

const LearnlyContext = createContext<LearnlyContextValue | null>(null);

export function LearnlyProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LearnlyUser | null>(null);
  const [progress, setProgress] = useState<ProgressState>({});
  const [isHydrated, setIsHydrated] = useState(false);

  // Re-runs whenever the signed-in user changes (not just once on mount) so
  // switching accounts on the same device loads THAT account's own progress
  // instead of leaving the previous account's in-memory state visible. A
  // signed-out state resets to empty rather than showing stale data.
  useEffect(() => {
    if (!user) {
      setProgress({});
      return;
    }
    AsyncStorage.getItem(progressKeyFor(user.uid))
      .then((storedProgress) => {
        setProgress(storedProgress ? (JSON.parse(storedProgress) as ProgressState) : {});
      })
      .catch(() => undefined);
  }, [user?.uid]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setIsHydrated(true);
        return;
      }
      try {
        const profile = await loadUserProfile(db, firebaseUser);
        setUser(profile);
      } catch {
        setUser(null);
      } finally {
        setIsHydrated(true);
      }
    });
    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'AUTH_ATTEMPT', {
      projectId: auth.app.options.projectId,
      emulator: isUsingFirebaseEmulator,
    });
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      logAuthDiagnostic(DIAGNOSTICS_ENABLED, 'AUTH_SUCCESS', { uid: credential.user.uid });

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
      setUser(profile);
      // Best-effort — the interim Firestore rule permits only this field to change here.
      updateDoc(doc(db, 'users', profile.uid), { lastLoginAt: serverTimestamp() }).catch(() => undefined);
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

  const persistProgress = async (next: ProgressState) => {
    setProgress(next);
    // markSessionComplete/setLastSession are only ever reachable from screens
    // gated behind auth, so `user` is always set in practice — this guard is
    // defensive only, matching the rest of this file's fail-soft style.
    if (!user) return;
    await AsyncStorage.setItem(progressKeyFor(user.uid), JSON.stringify(next));
  };

  const getCompletedCount = (courseId: string) => progress[courseId]?.completed.length ?? 0;
  const getCourseProgress = (courseId: string, totalSessions: number) => {
    if (!totalSessions) return 0;
    return Math.round((getCompletedCount(courseId) / totalSessions) * 100);
  };
  const getLastSessionId = (courseId: string) => progress[courseId]?.lastSessionId;

  const markSessionComplete = async (courseId: string, sessionId: string) => {
    const current = progress[courseId] ?? { completed: [], lastSessionId: sessionId };
    const completed = current.completed.includes(sessionId)
      ? current.completed
      : [...current.completed, sessionId];
    await persistProgress({ ...progress, [courseId]: { completed, lastSessionId: sessionId } });
  };

  const setLastSession = async (courseId: string, sessionId: string) => {
    const current = progress[courseId] ?? { completed: [], lastSessionId: sessionId };
    await persistProgress({ ...progress, [courseId]: { ...current, lastSessionId: sessionId } });
  };

  const value = useMemo(
    () => ({
      user,
      progress,
      isHydrated,
      signIn,
      signOut,
      changePassword,
      getCourseProgress,
      getCompletedCount,
      getLastSessionId,
      markSessionComplete,
      setLastSession,
    }),
    [user, progress, isHydrated],
  );

  return <LearnlyContext.Provider value={value}>{children}</LearnlyContext.Provider>;
}

export function useLearnly() {
  const context = useContext(LearnlyContext);
  if (!context) throw new Error('useLearnly must be used within LearnlyProvider');
  return context;
}