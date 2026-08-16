import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface DeleteCourseRequest {
  courseId: string;
}

/** Hard delete — permanently removes the course AND its sessions subcollection.
 * The rarer, explicit, irreversible action; the dashboard should default admins
 * to archiveCourse instead. */
export const deleteCourse = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<DeleteCourseRequest>;

  if (!data?.courseId) {
    throw new HttpsError('invalid-argument', 'courseId is required.');
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  await db.recursiveDelete(ref);
  return { ok: true };
});
