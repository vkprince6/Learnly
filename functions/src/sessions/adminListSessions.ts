import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface AdminListSessionsRequest {
  courseId: string;
}

function tsToIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

/** Admin-only listing of EVERY session for a course (published and
 * unpublished), ordered by sessionNumber — powers the course edit page's
 * session list, including drag-to-reorder, which needs the full set, not just
 * what a student is allowed to read. Same Admin-SDK-bypasses-rules rationale
 * as adminListCourses. */
export const adminListSessions = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<AdminListSessionsRequest>;

  if (!data?.courseId) {
    throw new HttpsError('invalid-argument', 'courseId is required.');
  }

  const db = getFirestore();
  const courseSnap = await db.collection('courses').doc(data.courseId).get();
  if (!courseSnap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  const snap = await db
    .collection('courses')
    .doc(data.courseId)
    .collection('sessions')
    .orderBy('sessionNumber', 'asc')
    .get();

  const sessions = snap.docs.map((doc) => {
    const s = doc.data();
    return {
      sessionId: doc.id,
      courseId: data.courseId as string,
      sessionNumber: s.sessionNumber as number,
      title: s.title as string,
      description: s.description as string,
      youtubeUrl: s.youtubeUrl as string,
      youtubeVideoId: s.youtubeVideoId as string,
      duration: (s.duration as string) ?? '',
      objectives: Array.isArray(s.objectives) ? (s.objectives as string[]) : [],
      ...(s.notes ? { notes: s.notes as string } : {}),
      isPublished: Boolean(s.isPublished),
      createdAt: tsToIso(s.createdAt) ?? new Date(0).toISOString(),
      updatedAt: tsToIso(s.updatedAt) ?? new Date(0).toISOString(),
      createdBy: (s.createdBy as string) ?? '',
    };
  });

  return { sessions };
});
