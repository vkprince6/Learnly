// Thin, mobile-specific wrapper around @workspace/shared's Firestore read
// functions — binds them to this app's own `db` instance so every existing
// call site (screens under app/) keeps calling getPublishedCourses(), getCourse(id),
// etc. with the exact same no-`db`-argument signatures as before. All the actual
// query logic now lives in packages/shared/src/courseQueries.ts, shared with the
// future web app.
//
// Admin-oriented writes (createCourse, updateCourse, ...) are intentionally NOT
// re-exported here: the student mobile app never needs them, and as of Milestone 5
// those write through Cloud Functions (see @workspace/shared's courseAdmin.ts),
// consumed by the admin web dashboard starting Milestone 6.
import * as shared from '@workspace/shared';
import { db } from '@/lib/firebase';

export type { Course, Session } from '@workspace/shared';
export { getCourseAccent } from '@workspace/shared';

export function getPublishedCourses() {
  return shared.getPublishedCourses(db);
}

export function getCourse(courseId: string) {
  return shared.getCourse(db, courseId);
}

export function getPublishedSessions(courseId: string) {
  return shared.getPublishedSessions(db, courseId);
}

export function getSession(courseId: string, sessionId: string) {
  return shared.getSession(db, courseId, sessionId);
}
