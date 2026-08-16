import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface ArchiveCourseRequest {
  courseId: string;
  archived: boolean;
}

/** Soft delete / restore — sets or clears `archivedAt`. Prefer this over
 * deleteCourse for the normal "remove from catalog" workflow; deleteCourse is
 * the rarer, explicit, irreversible action.
 *
 * Archiving also forces `isPublished: false` — archivedAt alone doesn't hide a
 * course from students (courseQueries.getPublishedCourses only filters on
 * isPublished), so without this an archived-but-still-published course would
 * keep appearing in the student catalog, defeating the point of archiving.
 * Restoring (archived: false) does NOT re-publish — an admin must explicitly
 * publish again, which is the safer default. */
export const archiveCourse = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<ArchiveCourseRequest>;

  if (!data?.courseId || typeof data.archived !== 'boolean') {
    throw new HttpsError('invalid-argument', 'courseId and archived (boolean) are required.');
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  await ref.update({
    archivedAt: data.archived ? FieldValue.serverTimestamp() : null,
    ...(data.archived ? { isPublished: false } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
});
