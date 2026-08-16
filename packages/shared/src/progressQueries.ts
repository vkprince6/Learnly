import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, arrayUnion, type Firestore, type Timestamp } from 'firebase/firestore';

/**
 * Per-user, per-course cloud progress — the `users/{uid}/progress/{courseId}`
 * subcollection reserved by firestore.rules since Milestone 5 specifically for
 * this (see the rule's own comment: "student web needs cross-device tracking").
 * Nothing wrote to it until now. Fully self-scoped by rules — a user may only
 * read/write their own progress, for any courseId — so no extra authorization
 * logic is needed here.
 *
 * Deliberately separate from apps/mobile's progress model: mobile stores
 * progress locally in AsyncStorage (device-only, no cross-device sync), which
 * is unrelated storage this module doesn't touch or duplicate — see
 * apps/mobile/context/LearnlyContext.tsx. Web has no local-device equivalent
 * to persist an authenticated user's progress across sessions/devices, so it
 * uses this already-provisioned Firestore subcollection instead.
 */
export interface CourseProgress {
  completed: string[];
  lastSessionId: string;
  updatedAt: Timestamp | null;
}

function progressFromDoc(snap: { data: () => unknown }): CourseProgress {
  const data = snap.data() as { completed?: string[]; lastSessionId?: string; updatedAt?: Timestamp };
  return {
    completed: data.completed ?? [],
    lastSessionId: data.lastSessionId ?? '',
    updatedAt: data.updatedAt ?? null,
  };
}

export async function getCourseProgress(db: Firestore, uid: string, courseId: string): Promise<CourseProgress | null> {
  const snapshot = await getDoc(doc(db, 'users', uid, 'progress', courseId));
  return snapshot.exists() ? progressFromDoc(snapshot) : null;
}

/** All of a user's per-course progress docs in one read — used by the progress
 * dashboard and "continue learning" so those pages cost exactly one Firestore
 * read regardless of how many courses the student has touched. */
export async function getAllProgress(db: Firestore, uid: string): Promise<Record<string, CourseProgress>> {
  const snapshot = await getDocs(collection(db, 'users', uid, 'progress'));
  const result: Record<string, CourseProgress> = {};
  for (const snap of snapshot.docs) {
    result[snap.id] = progressFromDoc(snap);
  }
  return result;
}

/** Marks a session complete and moves "continue learning" to it. `setDoc` with
 * `merge: true` + `arrayUnion` creates the doc on first use and is idempotent
 * on repeat calls — no read-before-write round trip needed. */
export async function markSessionComplete(db: Firestore, uid: string, courseId: string, sessionId: string): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'progress', courseId),
    { completed: arrayUnion(sessionId), lastSessionId: sessionId, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/** Records "this is the session the student was last looking at" without
 * marking it complete — powers Continue Learning for a course opened but not
 * yet finished. */
export async function setLastSession(db: Firestore, uid: string, courseId: string, sessionId: string): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'progress', courseId),
    { lastSessionId: sessionId, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/** Same rounding rule as apps/mobile's LearnlyContext.getCourseProgress — kept
 * here as the one shared formula so a third copy never gets written. */
export function computeProgressPercent(completedCount: number, totalSessions: number): number {
  if (!totalSessions) return 0;
  return Math.round((completedCount / totalSessions) * 100);
}
