import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface DeleteSessionRequest {
  courseId: string;
  sessionId: string;
}

export const deleteSession = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<DeleteSessionRequest>;

  if (!data?.courseId || !data?.sessionId) {
    throw new HttpsError('invalid-argument', 'courseId and sessionId are required.');
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId).collection('sessions').doc(data.sessionId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Session not found.');
  }

  await ref.delete();
  return { ok: true };
});
