import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface GrantAdminClaimRequest {
  uid: string;
}

/** Grants the `admin` custom claim to an existing user, callable only by an
 * existing admin (the very first admin is granted out-of-band by
 * functions/scripts/grant-first-admin.mjs, since no dashboard exists yet to
 * call this before any admin exists). Keeps users/{uid}.role in sync so the
 * client-visible field (used only for cosmetic UI branching, never
 * authorization) doesn't drift from the real, security-relevant claim. */
export const grantAdminClaim = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<GrantAdminClaimRequest>;

  if (!data?.uid) {
    throw new HttpsError('invalid-argument', 'uid is required.');
  }

  const auth = getAuth();
  const userRecord = await auth.getUser(data.uid).catch(() => null);
  if (!userRecord) {
    throw new HttpsError('not-found', 'User not found.');
  }

  await auth.setCustomUserClaims(data.uid, { ...(userRecord.customClaims ?? {}), admin: true });
  await getFirestore()
    .collection('users')
    .doc(data.uid)
    .set({ role: 'admin', updatedAt: FieldValue.serverTimestamp() }, { merge: true });

  return { ok: true };
});
