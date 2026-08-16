import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  where,
  type Firestore,
} from 'firebase/firestore';
import type { Course, Session } from './types';

// Student-facing reads, shared by mobile and web. Security is enforced entirely
// by Firestore rules (see firestore.rules), not by these functions — calling
// getCourse() on an unpublished course simply gets a permission-denied error
// from Firestore itself.
//
// Each function takes an already-initialized Firestore instance rather than
// importing a singleton — this package has no opinion on how a given app boots
// Firebase (mobile and web each wire up their own platform-appropriate client).

// Exported (not just used locally) so courseAdmin.ts's direct-Firestore admin
// reads — adminListCourses/adminGetCourse/adminListSessions, migrated off
// Cloud Functions for the Spark/₹0 architecture — can build the exact same
// Course/Session shape from a snapshot without duplicating this mapping.
export function courseFromDoc(snap: { id: string; data: () => unknown }): Course {
  return { courseId: snap.id, ...(snap.data() as Omit<Course, 'courseId'>) };
}

export function sessionFromDoc(courseId: string, snap: { id: string; data: () => unknown }): Session {
  return { sessionId: snap.id, courseId, ...(snap.data() as Omit<Session, 'sessionId' | 'courseId'>) };
}

export async function getPublishedCourses(db: Firestore): Promise<Course[]> {
  const snapshot = await getDocs(query(collection(db, 'courses'), where('isPublished', '==', true)));
  return snapshot.docs.map(courseFromDoc);
}

export async function getCourse(db: Firestore, courseId: string): Promise<Course | null> {
  const snapshot = await getDoc(doc(db, 'courses', courseId));
  return snapshot.exists() ? courseFromDoc(snapshot) : null;
}

export async function getPublishedSessions(db: Firestore, courseId: string): Promise<Session[]> {
  const snapshot = await getDocs(
    query(
      collection(db, 'courses', courseId, 'sessions'),
      where('isPublished', '==', true),
      orderBy('sessionNumber', 'asc'),
    ),
  );
  return snapshot.docs.map((snap) => sessionFromDoc(courseId, snap));
}

export async function getSession(db: Firestore, courseId: string, sessionId: string): Promise<Session | null> {
  const snapshot = await getDoc(doc(db, 'courses', courseId, 'sessions', sessionId));
  return snapshot.exists() ? sessionFromDoc(courseId, snapshot) : null;
}
