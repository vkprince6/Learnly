import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface CreateCourseRequest {
  title: string;
  description: string;
  thumbnailUrl: string;
  category: string;
  instructor: string;
  isPublished: boolean;
}

export const createCourse = onCall({ region: 'asia-south1' }, async (request) => {
  const uid = assertIsAdmin(request);
  const data = request.data as Partial<CreateCourseRequest>;

  if (!data?.title?.trim() || !data?.description?.trim() || !data?.category?.trim() || !data?.instructor?.trim()) {
    throw new HttpsError('invalid-argument', 'title, description, category, and instructor are required.');
  }

  const db = getFirestore();
  const now = FieldValue.serverTimestamp();
  const ref = await db.collection('courses').add({
    title: data.title.trim(),
    description: data.description.trim(),
    thumbnailUrl: data.thumbnailUrl?.trim() ?? '',
    category: data.category.trim(),
    instructor: data.instructor.trim(),
    isPublished: Boolean(data.isPublished),
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
  });

  return { courseId: ref.id };
});
