#!/usr/bin/env node
// One-time, LOCAL-ONLY bootstrap script. Grants the `admin` custom claim to an
// existing Firebase Auth user by email — this is how the very FIRST admin gets
// their claim, since no admin dashboard exists yet to grant it through the app
// (grantAdminClaim, the in-app Cloud Function, requires an existing admin to
// call it — this script breaks that chicken-and-egg problem).
//
// This is never deployed as an HTTPS endpoint. The only credential that can run
// it is a downloaded service-account key, which already requires the same trust
// level as being a Firebase project Owner/Editor — there is no new "make me
// admin" attack surface.
//
// USAGE:
//   1. The target user must already exist as a Firebase Auth user with a
//      users/{uid} Firestore profile doc (created via the Firebase Console —
//      same manual process used for every account so far). This script does
//      NOT create accounts or passwords.
//   2. Download a service-account key: Firebase Console → Project settings →
//      Service accounts → Generate new private key. Save it somewhere OUTSIDE
//      this repo (e.g. your Downloads folder) — never commit it, never place
//      it inside the project directory.
//   3. Run:
//        GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\service-account.json" \
//        node functions/scripts/grant-first-admin.mjs admin@example.com
//   4. Sign out and sign back in to that account in the app (custom claims
//      only appear in a freshly minted ID token).
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const email = process.argv[2];

if (!email) {
  console.error('Usage: node functions/scripts/grant-first-admin.mjs <email>');
  console.error('Requires GOOGLE_APPLICATION_CREDENTIALS to point at a downloaded service-account key.');
  process.exit(1);
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('ERROR: GOOGLE_APPLICATION_CREDENTIALS is not set.');
  console.error('Download a service-account key (Firebase Console → Project settings → Service accounts →');
  console.error('Generate new private key), save it OUTSIDE this repo, then set the env var to its path.');
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp();
}

async function main() {
  const auth = getAuth();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch {
    console.error(`ERROR: No Firebase Auth user found for "${email}".`);
    console.error('Create the account first via Firebase Console (Authentication → Users → Add user),');
    console.error('and its users/{uid} Firestore profile doc, exactly as done for previous accounts.');
    process.exit(1);
  }

  await auth.setCustomUserClaims(userRecord.uid, { ...(userRecord.customClaims ?? {}), admin: true });
  await getFirestore()
    .collection('users')
    .doc(userRecord.uid)
    .set({ role: 'admin', updatedAt: FieldValue.serverTimestamp() }, { merge: true });

  console.log(`Granted admin claim to ${email} (uid: ${userRecord.uid}).`);
  console.log('Sign out and sign back in (or hard-refresh) in the app for the claim to take effect.');
}

main().catch((error) => {
  console.error('FAILED:', error.message);
  process.exit(1);
});
