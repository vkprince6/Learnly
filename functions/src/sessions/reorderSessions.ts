import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface ReorderSessionsRequest {
  courseId: string;
  /** Full session list for the course, in its new display order. */
  orderedSessionIds: string[];
}

/** Renumbers `sessionNumber` 1..N to match `orderedSessionIds`, atomically.
 * Reuses the existing `sessionNumber` field as the sole ordering source of
 * truth — no separate `order` field, so the already-live composite index
 * (isPublished ASC, sessionNumber ASC) keeps working unchanged. */
export const reorderSessions = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<ReorderSessionsRequest>;

  if (!data?.courseId || !Array.isArray(data.orderedSessionIds) || data.orderedSessionIds.length === 0) {
    throw new HttpsError('invalid-argument', 'courseId and a non-empty orderedSessionIds array are required.');
  }

  const db = getFirestore();
  const sessionsRef = db.collection('courses').doc(data.courseId).collection('sessions');
  const existing = await sessionsRef.get();
  const existingIds = new Set(existing.docs.map((d) => d.id));

  if (data.orderedSessionIds.length !== existingIds.size || !data.orderedSessionIds.every((id) => existingIds.has(id))) {
    throw new HttpsError(
      'invalid-argument',
      'orderedSessionIds must contain exactly the current sessions of this course, each exactly once.',
    );
  }

  const batch = db.batch();
  data.orderedSessionIds.forEach((sessionId, index) => {
    batch.update(sessionsRef.doc(sessionId), {
      sessionNumber: index + 1,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();

  return { ok: true };
});
