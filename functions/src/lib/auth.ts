import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';

/**
 * Throws unless the caller is signed in AND carries the `admin` custom claim.
 * This is the ONLY authorization mechanism used for privileged writes — never
 * the client-readable `role` field on users/{uid} (see firestore.rules for why:
 * a client could claim any uid, so a Firestore-stored field is not proof of
 * identity). Every course/session-mutating function calls this first, before
 * touching Firestore.
 */
export function assertIsAdmin(request: CallableRequest<unknown>): string {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in required.');
  }
  if (request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
  return request.auth.uid;
}
