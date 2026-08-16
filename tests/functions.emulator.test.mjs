// Automated Cloud Functions verification, run entirely against the local
// Firestore + Auth + Functions emulators with a `demo-` project ID (the emulator
// SDKs refuse to talk to real Google servers for demo-* project IDs, so this can
// never reach production, by construction).
//
// Verifies: (1) assertIsAdmin correctly rejects unauthenticated and non-admin
// callers and accepts admins, for a representative course + session function
// each; (2) reorderSessions renumbers sessionNumber 1..N correctly.
//
// Run via: pnpm test:functions
// (builds functions/lib, then spins up the emulators, runs this, tears it down)
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithCustomToken, signOut } from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const PROJECT_ID = 'demo-learnly-functions-test';

if (getAdminApps().length === 0) {
  initializeAdminApp({ projectId: PROJECT_ID });
}
const adminAuth = getAdminAuth();
const adminDb = getAdminFirestore();

const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'fake-api-key' });
const clientAuth = getAuth(app);
const functions = getFunctions(app, 'asia-south1');
connectAuthEmulator(clientAuth, 'http://127.0.0.1:9199', { disableWarnings: true });
connectFunctionsEmulator(functions, '127.0.0.1', 5001);

/** @type {{name: string, expected: 'ALLOWED'|'DENIED', actual: 'ALLOWED'|'DENIED', pass: boolean}[]} */
const results = [];

function record(name, expected, actual) {
  results.push({ name, expected, actual, pass: expected === actual });
}

async function signInAs(uid) {
  const token = await adminAuth.createCustomToken(uid);
  await signInWithCustomToken(clientAuth, token);
}

async function callAs(uid, fnName, payload) {
  if (uid) {
    await signInAs(uid);
  } else {
    await signOut(clientAuth);
  }
  try {
    const { data } = await httpsCallable(functions, fnName)(payload);
    return { status: 'ALLOWED', data };
  } catch (error) {
    return { status: 'DENIED', code: error.code };
  }
}

async function main() {
  // --- Fixtures: one admin, one student (no claim) ---
  const adminUser = await adminAuth.createUser({ email: 'fn-admin@example.com', password: 'AdminPass123!' });
  await adminAuth.setCustomUserClaims(adminUser.uid, { admin: true });
  const studentUser = await adminAuth.createUser({ email: 'fn-student@example.com', password: 'StudentPass123!' });

  // --- assertIsAdmin gate: createCourse ---
  const unauth = await callAs(null, 'createCourse', {
    title: 'X', description: 'X', category: 'X', instructor: 'X', isPublished: false,
  });
  record('createCourse — unauthenticated', 'DENIED', unauth.status);

  const asStudent = await callAs(studentUser.uid, 'createCourse', {
    title: 'X', description: 'X', category: 'X', instructor: 'X', isPublished: false,
  });
  record('createCourse — non-admin student', 'DENIED', asStudent.status);

  const asAdmin = await callAs(adminUser.uid, 'createCourse', {
    title: 'Cloud Systems, Explained',
    description: 'Test course for functions verification.',
    category: 'Testing',
    instructor: 'Test Instructor',
    isPublished: true,
  });
  record('createCourse — admin', 'ALLOWED', asAdmin.status);
  const courseId = asAdmin.data?.courseId;
  if (!courseId) throw new Error('createCourse did not return a courseId — cannot continue.');

  // --- assertIsAdmin gate: createSession (also exercises server-side YouTube re-validation) ---
  const badUrl = await callAs(adminUser.uid, 'createSession', {
    courseId, sessionNumber: 1, title: 'S1', description: 'D1',
    youtubeUrl: 'https://example.com/not-youtube', duration: '5 min', objectives: [], isPublished: true,
  });
  record('createSession — invalid YouTube URL rejected', 'DENIED', badUrl.status);

  const sessionIds = [];
  for (let i = 1; i <= 3; i += 1) {
    const created = await callAs(adminUser.uid, 'createSession', {
      courseId, sessionNumber: i, title: `Session ${i}`, description: `Description ${i}`,
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: '10 min', objectives: [], isPublished: true,
    });
    if (created.status !== 'ALLOWED') throw new Error(`Failed to create fixture session ${i}: ${created.code}`);
    sessionIds.push(created.data.sessionId);
  }
  record('createSession — admin (x3 fixture sessions)', 'ALLOWED', 'ALLOWED');

  const studentReorder = await callAs(studentUser.uid, 'reorderSessions', {
    courseId, orderedSessionIds: sessionIds,
  });
  record('reorderSessions — non-admin student', 'DENIED', studentReorder.status);

  // --- reorderSessions correctness: reverse the 3 sessions, verify renumbering ---
  const reversed = [...sessionIds].reverse();
  const reorder = await callAs(adminUser.uid, 'reorderSessions', { courseId, orderedSessionIds: reversed });
  record('reorderSessions — admin', 'ALLOWED', reorder.status);

  const sessionsSnap = await adminDb.collection('courses').doc(courseId).collection('sessions').get();
  const byId = new Map(sessionsSnap.docs.map((d) => [d.id, d.data().sessionNumber]));
  const renumberedCorrectly = reversed.every((id, index) => byId.get(id) === index + 1);
  record('reorderSessions — sessionNumber matches new order', 'ALLOWED', renumberedCorrectly ? 'ALLOWED' : 'DENIED');

  // --- Milestone 6: admin-only reads (adminListCourses/adminGetCourse/adminListSessions) ---
  // Create a second, UNPUBLISHED draft course — this is exactly the case Firestore
  // rules block for the client SDK (even for admins), so these functions existing
  // and working correctly is what makes the dashboard able to show drafts at all.
  const draftCourse = await callAs(adminUser.uid, 'createCourse', {
    title: 'Draft Course (M6)', description: 'Unpublished draft.', category: 'Testing',
    instructor: 'Test Instructor', isPublished: false,
  });
  record('createCourse — draft (unpublished) fixture', 'ALLOWED', draftCourse.status);
  const draftCourseId = draftCourse.data?.courseId;

  const listUnauth = await callAs(null, 'adminListCourses', {});
  record('adminListCourses — unauthenticated', 'DENIED', listUnauth.status);
  const listAsStudent = await callAs(studentUser.uid, 'adminListCourses', {});
  record('adminListCourses — non-admin student', 'DENIED', listAsStudent.status);
  const listAsAdmin = await callAs(adminUser.uid, 'adminListCourses', {});
  record('adminListCourses — admin', 'ALLOWED', listAsAdmin.status);
  const listIncludesDraft = listAsAdmin.status === 'ALLOWED'
    && listAsAdmin.data.courses.some((c) => c.courseId === draftCourseId && c.isPublished === false);
  record('adminListCourses — result includes the unpublished draft', 'ALLOWED', listIncludesDraft ? 'ALLOWED' : 'DENIED');

  const getUnauth = await callAs(null, 'adminGetCourse', { courseId: draftCourseId });
  record('adminGetCourse — unauthenticated', 'DENIED', getUnauth.status);
  const getAsStudent = await callAs(studentUser.uid, 'adminGetCourse', { courseId: draftCourseId });
  record('adminGetCourse — non-admin student', 'DENIED', getAsStudent.status);
  const getAsAdmin = await callAs(adminUser.uid, 'adminGetCourse', { courseId: draftCourseId });
  record('adminGetCourse — admin, returns the draft', 'ALLOWED', getAsAdmin.status === 'ALLOWED' && getAsAdmin.data.course.courseId === draftCourseId ? 'ALLOWED' : 'DENIED');

  const unpublishedSession = await callAs(adminUser.uid, 'createSession', {
    courseId, sessionNumber: 4, title: 'Unpublished Session', description: 'Draft session.',
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: '5 min', objectives: [], isPublished: false,
  });
  const unpublishedSessionId = unpublishedSession.data?.sessionId;

  const listSessionsUnauth = await callAs(null, 'adminListSessions', { courseId });
  record('adminListSessions — unauthenticated', 'DENIED', listSessionsUnauth.status);
  const listSessionsAsStudent = await callAs(studentUser.uid, 'adminListSessions', { courseId });
  record('adminListSessions — non-admin student', 'DENIED', listSessionsAsStudent.status);
  const listSessionsAsAdmin = await callAs(adminUser.uid, 'adminListSessions', { courseId });
  const includesUnpublishedSession = listSessionsAsAdmin.status === 'ALLOWED'
    && listSessionsAsAdmin.data.sessions.some((s) => s.sessionId === unpublishedSessionId && s.isPublished === false);
  record('adminListSessions — admin, includes the unpublished session', 'ALLOWED', includesUnpublishedSession ? 'ALLOWED' : 'DENIED');

  // --- Milestone 6: archiveCourse also forces isPublished:false (see archiveCourse.ts) ---
  await callAs(adminUser.uid, 'setCoursePublished', { courseId: draftCourseId, isPublished: true });
  await callAs(adminUser.uid, 'archiveCourse', { courseId: draftCourseId, archived: true });
  const archivedSnap = await adminDb.collection('courses').doc(draftCourseId).get();
  const archivedForcedUnpublished = archivedSnap.data()?.isPublished === false && !!archivedSnap.data()?.archivedAt;
  record('archiveCourse — archiving forces isPublished to false', 'ALLOWED', archivedForcedUnpublished ? 'ALLOWED' : 'DENIED');

  console.table(results.map((r) => ({ Test: r.name, Expected: r.expected, Actual: r.actual, Result: r.pass ? 'PASS' : 'FAIL' })));

  const failed = results.filter((r) => !r.pass);
  if (failed.length > 0) {
    console.error(`\n${failed.length} test(s) FAILED.`);
    process.exit(1);
  }
  console.log('\nAll tests PASSED.');
}

main().catch((err) => {
  console.error('TEST HARNESS ERROR:', err);
  process.exit(1);
});
