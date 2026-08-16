import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { httpsCallable, type Functions } from 'firebase/functions';
import { courseFromDoc, sessionFromDoc } from './courseQueries';
import type { Course, Session } from './types';
import { extractYouTubeVideoId } from './youtube';

// Milestone 6.1 — Spark/₹0 migration. Every course/session write below now
// goes directly through the client Firestore SDK instead of a Cloud Function
// (which requires the Blaze plan to deploy — see the approved architecture
// report). The authorization boundary is UNCHANGED: firestore.rules require
// `request.auth.token.admin == true` for every one of these operations, the
// exact same `admin` custom claim assertIsAdmin() checked server-side before.
// functions/src/** is kept in the repo, untouched and still tested, as a
// reference/fallback — it is simply not deployed or depended on today.
//
// Firestore rules can independently re-verify every "server-derived" value
// below (createdBy == request.auth.uid, createdAt/updatedAt == request.time,
// archive-forces-unpublish, immutable fields unchanged, etc.) — see
// firestore.rules for the authoritative enforcement. This module computes the
// same values the (now-dormant) Cloud Functions used to, so a well-behaved
// client always satisfies those rules; a malicious client attempting to lie
// about any of them is independently rejected by the rules regardless.
//
// createdBy (both) and youtubeVideoId (session) are deliberately excluded
// from the client-supplied input types below — this module derives both
// itself (createdBy from the `uid` parameter, which callers get from their
// own authenticated session; youtubeVideoId from youtubeUrl via
// extractYouTubeVideoId) rather than trusting arbitrary client input for them.
export type NewCourseInput = Omit<Course, 'courseId' | 'createdAt' | 'updatedAt' | 'archivedAt' | 'createdBy'>;
export type NewSessionInput = Omit<
  Session,
  'sessionId' | 'courseId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'youtubeVideoId'
>;

export async function createCourse(db: Firestore, uid: string, input: NewCourseInput): Promise<string> {
  const ref = await addDoc(collection(db, 'courses'), {
    ...input,
    archivedAt: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateCourse(
  db: Firestore,
  courseId: string,
  patch: Partial<Omit<Course, 'courseId' | 'createdAt' | 'createdBy' | 'archivedAt'>>,
): Promise<void> {
  await updateDoc(doc(db, 'courses', courseId), { ...patch, updatedAt: serverTimestamp() });
}

export async function setCoursePublished(db: Firestore, courseId: string, isPublished: boolean): Promise<void> {
  await updateDoc(doc(db, 'courses', courseId), { isPublished, updatedAt: serverTimestamp() });
}

/** Archiving forces isPublished:false in the same write (see firestore.rules —
 * the rule requires this atomically, not just this function). Restoring
 * (archived: false) does NOT re-publish — an admin must explicitly publish
 * again, the safer default, matching the pre-migration behavior exactly. */
export async function archiveCourse(db: Firestore, courseId: string, archived: boolean): Promise<void> {
  await updateDoc(doc(db, 'courses', courseId), {
    archivedAt: archived ? serverTimestamp() : null,
    ...(archived ? { isPublished: false } : {}),
    updatedAt: serverTimestamp(),
  });
}

/** Hard delete — permanently removes the course AND its sessions subcollection.
 * The client SDK has no recursive-delete primitive (that was an Admin-SDK-only
 * capability the Cloud Function used), so this deletes every session first via
 * a batch, then the course document — sessions-first specifically so that if
 * this is interrupted partway, the recoverable failure mode is "an empty
 * course still exists" rather than "orphaned, unreachable session docs under a
 * deleted course path." This is NOT a single atomic operation the way
 * recursiveDelete conceptually was; each step is independently authorized by
 * firestore.rules (isAdmin() on both the sessions and the course delete). */
export async function deleteCourse(db: Firestore, courseId: string): Promise<void> {
  const sessionsRef = collection(db, 'courses', courseId, 'sessions');
  const snap = await getDocs(sessionsRef);

  // Firestore batches cap at 500 operations — chunk defensively even though a
  // real course realistically has a handful of sessions, never hundreds.
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 450) {
    const batch = writeBatch(db);
    for (const sessionDoc of docs.slice(i, i + 450)) {
      batch.delete(sessionDoc.ref);
    }
    await batch.commit();
  }

  await deleteDoc(doc(db, 'courses', courseId));
}

export async function createSession(
  db: Firestore,
  uid: string,
  courseId: string,
  input: NewSessionInput,
): Promise<string> {
  const youtubeVideoId = extractYouTubeVideoId(input.youtubeUrl);
  if (!youtubeVideoId) {
    throw new Error('youtubeUrl is not a recognized YouTube video link.');
  }
  const ref = await addDoc(collection(db, 'courses', courseId, 'sessions'), {
    ...input,
    courseId,
    youtubeVideoId,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateSession(
  db: Firestore,
  courseId: string,
  sessionId: string,
  patch: Partial<Omit<Session, 'sessionId' | 'courseId' | 'createdAt' | 'createdBy' | 'youtubeVideoId'>>,
): Promise<void> {
  const resolved: Record<string, unknown> = { ...patch, updatedAt: serverTimestamp() };
  // Re-derive youtubeVideoId whenever youtubeUrl changes — never trust a
  // separately-supplied videoId; firestore.rules independently re-validates
  // the final stored value's shape regardless.
  if ('youtubeUrl' in patch && typeof patch.youtubeUrl === 'string') {
    const youtubeVideoId = extractYouTubeVideoId(patch.youtubeUrl);
    if (!youtubeVideoId) {
      throw new Error('youtubeUrl is not a recognized YouTube video link.');
    }
    resolved.youtubeVideoId = youtubeVideoId;
  }
  await updateDoc(doc(db, 'courses', courseId, 'sessions', sessionId), resolved);
}

export async function setSessionPublished(
  db: Firestore,
  courseId: string,
  sessionId: string,
  isPublished: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'courses', courseId, 'sessions', sessionId), { isPublished, updatedAt: serverTimestamp() });
}

export async function deleteSession(db: Firestore, courseId: string, sessionId: string): Promise<void> {
  await deleteDoc(doc(db, 'courses', courseId, 'sessions', sessionId));
}

/** `orderedSessionIds` is the full session list in its new display order; this
 * renumbers `sessionNumber` 1..N to match, via one atomic writeBatch (either
 * every update in the batch commits, or none does — a Firestore guarantee
 * independent of rules).
 *
 * IMPORTANT, HONEST LIMITATION: unlike the old reorderSessions Cloud Function,
 * firestore.rules CANNOT prove — across a whole batch — that the resulting
 * sessionNumber values are exactly 1..N with no duplicates or gaps; rules
 * evaluate each document in the batch independently, not the batch as a
 * whole. This function mitigates that by always fetching the CURRENT complete
 * session list itself first and validating it against the caller's requested
 * order before writing (the same set-equality check the old function did),
 * so a well-behaved caller can't produce a malformed result — but this is a
 * data-integrity safeguard in trusted client code, not a rules-enforced
 * guarantee. It does not weaken the actual security boundary: a student can
 * never reach this function's write at all (isAdmin() gates every session
 * update in firestore.rules), so this limitation only concerns a
 * hypothetical bug in an already-authenticated admin client, never
 * unauthorized access. */
export async function reorderSessions(db: Firestore, courseId: string, orderedSessionIds: string[]): Promise<void> {
  const snap = await getDocs(collection(db, 'courses', courseId, 'sessions'));
  const existingIds = new Set(snap.docs.map((d) => d.id));

  if (
    orderedSessionIds.length !== existingIds.size ||
    !orderedSessionIds.every((id) => existingIds.has(id))
  ) {
    throw new Error('orderedSessionIds must contain exactly the current sessions of this course, each exactly once.');
  }

  const batch = writeBatch(db);
  orderedSessionIds.forEach((sessionId, index) => {
    batch.update(doc(db, 'courses', courseId, 'sessions', sessionId), {
      sessionNumber: index + 1,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

/** Admin-only listing of every course (published, draft, and archived) — a
 * direct Firestore read, authorized by firestore.rules' `isAdmin()` OR-branch
 * on the read rule (published content stays readable to any signed-in user;
 * everything else requires the admin custom claim). Returns the same `Course`
 * shape (with native Firestore Timestamps) as the student-facing
 * getPublishedCourses — there is no longer a separate serialization format,
 * since direct reads don't cross the callable-functions JSON transport that
 * originally required the ISO-string AdminCourse/AdminSession workaround. */
export async function adminListCourses(db: Firestore): Promise<Course[]> {
  const snapshot = await getDocs(query(collection(db, 'courses'), orderBy('updatedAt', 'desc')));
  return snapshot.docs.map(courseFromDoc);
}

export async function adminGetCourse(db: Firestore, courseId: string): Promise<Course> {
  const snapshot = await getDoc(doc(db, 'courses', courseId));
  if (!snapshot.exists()) {
    throw new Error('Course not found.');
  }
  return courseFromDoc(snapshot);
}

/** Admin-only listing of every session for a course (published and
 * unpublished), ordered by sessionNumber. */
export async function adminListSessions(db: Firestore, courseId: string): Promise<Session[]> {
  const courseSnap = await getDoc(doc(db, 'courses', courseId));
  if (!courseSnap.exists()) {
    throw new Error('Course not found.');
  }
  const snapshot = await getDocs(query(collection(db, 'courses', courseId, 'sessions'), orderBy('sessionNumber', 'asc')));
  return snapshot.docs.map((snap) => sessionFromDoc(courseId, snap));
}

// grantAdminClaim/revokeAdminClaim CANNOT move to direct Firestore writes —
// setting a Firebase Auth custom claim is an Admin-SDK-only capability on any
// plan, Spark or Blaze. These remain callable-only, kept for a possible future
// Blaze decision; they are not wired to any UI today (unchanged from M6 —
// admin management was already deferred to a later milestone).
export async function grantAdminClaim(functions: Functions, uid: string): Promise<void> {
  const call = httpsCallable(functions, 'grantAdminClaim');
  await call({ uid });
}

export async function revokeAdminClaim(functions: Functions, uid: string): Promise<void> {
  const call = httpsCallable(functions, 'revokeAdminClaim');
  await call({ uid });
}
