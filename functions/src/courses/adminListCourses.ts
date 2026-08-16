import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

function tsToIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

/** Admin-only listing of EVERY course (published, draft, and archived) — the
 * counterpart read to the write functions above. Firestore rules deny reading
 * unpublished courses to everyone, including admins (see firestore.rules), so
 * the admin dashboard cannot list drafts via the client SDK at all; this
 * function uses the Admin SDK (which bypasses rules) and re-applies the same
 * `admin` custom-claim gate as every write function instead. Timestamps are
 * converted to ISO strings for transport — see @workspace/shared's
 * AdminCourse type, which intentionally differs from the client-read Course
 * type for this reason. */
export const adminListCourses = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const db = getFirestore();
  const snap = await db.collection('courses').orderBy('updatedAt', 'desc').get();

  const courses = snap.docs.map((doc) => {
    const data = doc.data();
    return {
      courseId: doc.id,
      title: data.title as string,
      description: data.description as string,
      thumbnailUrl: (data.thumbnailUrl as string) ?? '',
      category: data.category as string,
      instructor: data.instructor as string,
      isPublished: Boolean(data.isPublished),
      archivedAt: tsToIso(data.archivedAt),
      createdAt: tsToIso(data.createdAt) ?? new Date(0).toISOString(),
      updatedAt: tsToIso(data.updatedAt) ?? new Date(0).toISOString(),
      createdBy: (data.createdBy as string) ?? '',
    };
  });

  return { courses };
});
