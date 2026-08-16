import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface SetCoursePublishedRequest {
  courseId: string;
  isPublished: boolean;
}

export const setCoursePublished = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<SetCoursePublishedRequest>;

  if (!data?.courseId || typeof data.isPublished !== 'boolean') {
    throw new HttpsError('invalid-argument', 'courseId and isPublished (boolean) are required.');
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  await ref.update({ isPublished: data.isPublished, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});
