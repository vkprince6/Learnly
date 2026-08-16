import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';

// Milestone 9 — Student Management. Every write here is independently
// re-verified by firestore.rules (the `admin` custom claim, plus a strict
// affectedKeys().hasOnly() allowlist on both the create and update rules) —
// this module computes the same safe payload shape the rules expect, but the
// rules themselves are the actual security boundary, not this file. See
// firestore.rules' users/{uid} block for the authoritative enforcement.

/** Richer than `LearnlyUser` (the logged-in session's own minimal profile
 * type) — includes the timestamp fields the admin's student list/detail
 * views need, which an ordinary session has no reason to load about itself. */
export interface StudentProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'student';
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
}

function studentFromDoc(snap: { id: string; data: () => unknown }): StudentProfile {
  return { uid: snap.id, ...(snap.data() as Omit<StudentProfile, 'uid'>) };
}

/** Every student profile — a plain collection query, not a client-side scan
 * of the whole `users` collection: `where('role','==','student')` means
 * Firestore itself excludes admin docs server-side, this never even reads
 * them. Authorized by firestore.rules' `allow read: if isAdmin() || self` —
 * before this milestone, an admin had NO way to read any profile but their
 * own at all. */
export async function adminListStudents(db: Firestore): Promise<StudentProfile[]> {
  const snapshot = await getDocs(query(collection(db, 'users'), where('role', '==', 'student')));
  return snapshot.docs.map(studentFromDoc);
}

export async function adminGetStudent(db: Firestore, uid: string): Promise<StudentProfile | null> {
  const snapshot = await getDoc(doc(db, 'users', uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  if (data.role !== 'student') return null; // never let this surface an admin doc, even by direct uid guess
  return studentFromDoc(snapshot);
}

/** Safe-field edit — name/phone only. Never touches uid/email/role/createdAt;
 * firestore.rules independently re-enforces the exact same restriction, so a
 * bug here can't become a privilege-escalation path. */
export async function updateStudentProfile(
  db: Firestore,
  uid: string,
  patch: { name?: string; phone?: string },
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { ...patch, updatedAt: serverTimestamp() });
}

/** Deactivating a student relies entirely on the existing, already-tested
 * isActive check in AuthContext/LearnlyContext — this function does nothing
 * more than flip that one field. Self-deactivation is prevented at the UI
 * layer (the caller never renders this action for the signed-in admin's own
 * uid) — see apps/web/src/routes/StudentDetailPage.tsx. */
export async function setStudentActive(db: Firestore, uid: string, isActive: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { isActive, updatedAt: serverTimestamp() });
}

export interface NewStudentProfileInput {
  name: string;
  email: string;
  phone?: string;
  mustChangePassword: boolean;
}

/** Creates the Firestore profile doc for a student whose Firebase Auth
 * account already exists (see adminAccountCreation.ts — the Auth account is
 * always created FIRST, this is step two). `role` is hardcoded to
 * `'student'` here and independently re-verified by firestore.rules' create
 * rule — there is no code path, in this function or in the rule, through
 * which an admin-creation form could ever produce role:'admin'. */
export async function createStudentProfileDoc(
  db: Firestore,
  uid: string,
  input: NewStudentProfileInput,
): Promise<void> {
  await setDoc(doc(db, 'users', uid), {
    uid,
    name: input.name,
    email: input.email,
    ...(input.phone ? { phone: input.phone } : {}),
    role: 'student',
    isActive: true,
    mustChangePassword: input.mustChangePassword,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
