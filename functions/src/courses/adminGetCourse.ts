import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface AdminGetCourseRequest {
  courseId: string;
}

function tsToIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

/** Admin-only single-course fetch, regardless of publish state — used by the
 * course edit page on direct navigation/reload, where the dashboard's cached
 * adminListCourses result may not be available yet. Same rationale as
 * adminListCourses: Firestore rules deny this read to the client SDK by
 * design, so this goes through the Admin SDK behind the same admin gate. */
export const adminGetCourse = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<AdminGetCourseRequest>;

  if (!data?.courseId) {
    throw new HttpsError('invalid-argument', 'courseId is required.');
  }

  const snap = await getFirestore().collection('courses').doc(data.courseId).get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  const doc = snap.data()!;
  return {
    course: {
      courseId: snap.id,
      title: doc.title as string,
      description: doc.description as string,
      thumbnailUrl: (doc.thumbnailUrl as string) ?? '',
      category: doc.category as string,
      instructor: doc.instructor as string,
      isPublished: Boolean(doc.isPublished),
      archivedAt: tsToIso(doc.archivedAt),
      createdAt: tsToIso(doc.createdAt) ?? new Date(0).toISOString(),
      updatedAt: tsToIso(doc.updatedAt) ?? new Date(0).toISOString(),
      createdBy: (doc.createdBy as string) ?? '',
    },
  };
});
