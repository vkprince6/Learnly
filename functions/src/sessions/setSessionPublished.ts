import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface SetSessionPublishedRequest {
  courseId: string;
  sessionId: string;
  isPublished: boolean;
}

export const setSessionPublished = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<SetSessionPublishedRequest>;

  if (!data?.courseId || !data?.sessionId || typeof data.isPublished !== 'boolean') {
    throw new HttpsError('invalid-argument', 'courseId, sessionId, and isPublished (boolean) are required.');
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId).collection('sessions').doc(data.sessionId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Session not found.');
  }

  await ref.update({ isPublished: data.isPublished, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});
