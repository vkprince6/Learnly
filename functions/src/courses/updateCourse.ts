import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

// Fields an admin may change on an existing course. Deliberately excludes
// courseId/createdAt/createdBy/archivedAt — archiving has its own function
// (archiveCourse) so it isn't accidentally cleared by an unrelated edit.
const EDITABLE_FIELDS = ['title', 'description', 'thumbnailUrl', 'category', 'instructor', 'isPublished'] as const;

interface UpdateCourseRequest {
  courseId: string;
  patch: Partial<Record<(typeof EDITABLE_FIELDS)[number], unknown>>;
}

export const updateCourse = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<UpdateCourseRequest>;

  if (!data?.courseId || typeof data.patch !== 'object' || data.patch === null) {
    throw new HttpsError('invalid-argument', 'courseId and patch are required.');
  }

  const patch: Record<string, unknown> = {};
  for (const key of EDITABLE_FIELDS) {
    if (key in data.patch) patch[key] = data.patch[key];
  }
  if (Object.keys(patch).length === 0) {
    throw new HttpsError('invalid-argument', 'patch must include at least one editable field.');
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});
