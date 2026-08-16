import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface RevokeAdminClaimRequest {
  uid: string;
}

export const revokeAdminClaim = onCall({ region: 'asia-south1' }, async (request) => {
  const callerUid = assertIsAdmin(request);
  const data = request.data as Partial<RevokeAdminClaimRequest>;

  if (!data?.uid) {
    throw new HttpsError('invalid-argument', 'uid is required.');
  }
  if (data.uid === callerUid) {
    throw new HttpsError('failed-precondition', 'You cannot revoke your own admin access.');
  }

  const auth = getAuth();
  const userRecord = await auth.getUser(data.uid).catch(() => null);
  if (!userRecord) {
    throw new HttpsError('not-found', 'User not found.');
  }

  const claims = { ...(userRecord.customClaims ?? {}) };
  delete claims.admin;
  await auth.setCustomUserClaims(data.uid, claims);
  await getFirestore()
    .collection('users')
    .doc(data.uid)
    .set({ role: 'student', updatedAt: FieldValue.serverTimestamp() }, { merge: true });

  return { ok: true };
});
