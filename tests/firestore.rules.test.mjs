// Automated Firestore security-rule verification. Runs entirely against the
// local Firestore emulator with a `demo-` project ID — the emulator SDK
// refuses to talk to real Google servers for demo-* project IDs, so this can
// never reach production, by construction.
//
// Run via: pnpm test:rules  (spins up the emulator, runs this, tears it down)
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

const STUDENT_UID = 'student-test-uid';
const OTHER_UID = 'someone-else-uid';
const ADMIN_UID = 'admin-test-uid';
// Same uid as a plain student, EXCEPT its users/{uid} Firestore doc claims
// role: 'admin' — used to prove role is never sufficient, only the token claim.
const IMPOSTOR_UID = 'impostor-admin-uid';

// --- Milestone 4/6.1: courses/sessions fixtures ---
const PUBLISHED_COURSE_ID = 'published-course';
const UNPUBLISHED_COURSE_ID = 'unpublished-course';
const ARCHIVED_COURSE_ID = 'archived-course';
const PUBLISHED_SESSION_ID = 'published-session';
const UNPUBLISHED_SESSION_ID = 'unpublished-session';
const REORDER_COURSE_ID = 'reorder-course';
const REORDER_SESSION_IDS = ['reorder-session-a', 'reorder-session-b', 'reorder-session-c'];

function makeCourse({ isPublished = false, archived = false } = {}) {
  return {
    title: 'Test Course',
    description: 'A test course.',
    thumbnailUrl: 'https://example.com/thumb.jpg',
    category: 'Testing',
    instructor: 'Test Instructor',
    isPublished,
    archivedAt: archived ? new Date('2026-01-01T00:00:00Z') : null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    createdBy: ADMIN_UID,
  };
}

function makeSession(courseId, { isPublished = false, sessionNumber = 1 } = {}) {
  return {
    courseId,
    sessionNumber,
    title: 'Test Session',
    description: 'A test session.',
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    duration: '10 min',
    objectives: ['Learn something'],
    isPublished,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    createdBy: ADMIN_UID,
  };
}

// Payloads a CLIENT would actually submit to create/update — using
// serverTimestamp() (not a fixed Date) since the rules require
// createdAt/updatedAt to equal request.time, exactly what the real
// @workspace/shared courseAdmin.ts functions send.
function newCoursePayload(overrides = {}) {
  return {
    title: 'New Course',
    description: 'New course description.',
    thumbnailUrl: 'https://example.com/thumb.jpg',
    category: 'Testing',
    instructor: 'Test Instructor',
    isPublished: false,
    archivedAt: null,
    createdBy: ADMIN_UID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function newSessionPayload(courseId, overrides = {}) {
  return {
    courseId,
    sessionNumber: 1,
    title: 'New Session',
    description: 'New session description.',
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    duration: '10 min',
    objectives: ['Learn something'],
    isPublished: false,
    createdBy: ADMIN_UID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

// NOTE: `uid` is included here because the rule's defense-in-depth check
// (`request.resource.data.uid == resource.data.uid`) does a direct dot-access,
// which *throws* in the Firestore rules language when the field is absent on
// either side — denying the entire write, not just the uid change. Confirmed via
// this suite: without a `uid` field, even the legitimate mustChangePassword-only
// update gets denied. If real users/{uid} docs do NOT actually carry a `uid`
// field, every self-service write (including the password-change flow) would be
// broken in production too — see the Milestone 3 report for how this was verified
// against the real behavior you observed.
const BASE_DOC = {
  name: 'Test Student',
  email: 'student@example.com',
  role: 'student',
  isActive: true,
  mustChangePassword: true,
  uid: STUDENT_UID,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

let testEnv;
/** @type {{name: string, operation: string, expected: 'ALLOWED'|'DENIED', actual: 'ALLOWED'|'DENIED', pass: boolean}[]} */
const results = [];

async function seedStudentDoc() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', STUDENT_UID), BASE_DOC);
  });
}

async function attemptAsStudent(patch) {
  const ctx = testEnv.authenticatedContext(STUDENT_UID);
  const ref = doc(ctx.firestore(), 'users', STUDENT_UID);
  try {
    await updateDoc(ref, patch);
    return 'ALLOWED';
  } catch {
    return 'DENIED';
  }
}

async function record(label, operation, expected, run) {
  await seedStudentDoc(); // reset to a clean baseline before every test
  const actual = await run();
  results.push({ name: label, operation, expected, actual, pass: actual === expected });
}

// --- Milestone 4/6.1: courses/sessions helpers ---

async function seedCoursesAndSessions() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'courses', PUBLISHED_COURSE_ID), makeCourse({ isPublished: true }));
    await setDoc(doc(firestore, 'courses', UNPUBLISHED_COURSE_ID), makeCourse({ isPublished: false }));
    await setDoc(doc(firestore, 'courses', ARCHIVED_COURSE_ID), makeCourse({ isPublished: false, archived: true }));
    await setDoc(
      doc(firestore, 'courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID),
      makeSession(PUBLISHED_COURSE_ID, { isPublished: true, sessionNumber: 1 }),
    );
    await setDoc(
      doc(firestore, 'courses', PUBLISHED_COURSE_ID, 'sessions', UNPUBLISHED_SESSION_ID),
      makeSession(PUBLISHED_COURSE_ID, { isPublished: false, sessionNumber: 2 }),
    );
    // Impostor: a plain (non-claim) uid whose Firestore profile LIES about role.
    await setDoc(doc(firestore, 'users', IMPOSTOR_UID), {
      uid: IMPOSTOR_UID, name: 'Impostor', email: 'impostor@example.com',
      role: 'admin', isActive: true, mustChangePassword: false,
      createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-01-01T00:00:00Z'),
    });
    // Fixture course + 3 sessions dedicated to reorder tests.
    await setDoc(doc(firestore, 'courses', REORDER_COURSE_ID), makeCourse({ isPublished: true }));
    for (const [index, sessionId] of REORDER_SESSION_IDS.entries()) {
      await setDoc(
        doc(firestore, 'courses', REORDER_COURSE_ID, 'sessions', sessionId),
        makeSession(REORDER_COURSE_ID, { isPublished: true, sessionNumber: index + 1 }),
      );
    }
  });
}

async function attemptRead(context, ...pathSegments) {
  try {
    await getDoc(doc(context.firestore(), ...pathSegments));
    return 'ALLOWED';
  } catch {
    return 'DENIED';
  }
}

async function attemptCreate(context, collectionSegments, data) {
  try {
    await addDoc(collection(context.firestore(), ...collectionSegments), data);
    return 'ALLOWED';
  } catch {
    return 'DENIED';
  }
}

async function attemptUpdate(context, pathSegments, patch) {
  try {
    await updateDoc(doc(context.firestore(), ...pathSegments), patch);
    return 'ALLOWED';
  } catch {
    return 'DENIED';
  }
}

async function attemptDelete(context, pathSegments) {
  try {
    await deleteDoc(doc(context.firestore(), ...pathSegments));
    return 'ALLOWED';
  } catch {
    return 'DENIED';
  }
}

async function recordCourseTest(label, operation, expected, run) {
  await seedCoursesAndSessions(); // reset to a clean baseline before every test
  const actual = await run();
  results.push({ name: label, operation, expected, actual, pass: actual === expected });
}

// --- Milestone 5: users/{uid}/progress/{courseId} helpers ---

const PROGRESS_COURSE_ID = 'progress-course';

async function seedProgressDoc() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID), {
      completed: ['session-1'],
      lastSessionId: 'session-1',
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    });
  });
}

async function attemptSet(context, pathSegments, data) {
  try {
    await setDoc(doc(context.firestore(), ...pathSegments), data, { merge: true });
    return 'ALLOWED';
  } catch {
    return 'DENIED';
  }
}

async function recordProgressTest(label, operation, expected, run) {
  await seedProgressDoc(); // reset to a clean baseline before every test
  const actual = await run();
  results.push({ name: label, operation, expected, actual, pass: actual === expected });
}

// --- Milestone 9: users/{uid} student-management fixtures ---

const MANAGED_STUDENT_UID = 'managed-student-uid';
const NEW_STUDENT_UID = 'new-student-uid'; // Auth account already "exists" (per the M9 flow), profile doc does not yet

async function seedUserManagementFixtures() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', ADMIN_UID), {
      uid: ADMIN_UID, name: 'Admin Person', email: 'admin@example.com',
      role: 'admin', isActive: true, mustChangePassword: false,
      createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-01-01T00:00:00Z'),
    });
    await setDoc(doc(firestore, 'users', MANAGED_STUDENT_UID), {
      uid: MANAGED_STUDENT_UID, name: 'Managed Student', email: 'managed-student@example.com', phone: '9876543210',
      role: 'student', isActive: true, mustChangePassword: false,
      createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-01-01T00:00:00Z'),
    });
    // NEW_STUDENT_UID deliberately has NO profile doc yet — this is the state
    // right after the Firebase Auth account is created but before the
    // Firestore create-profile write, matching the real two-step flow.
  });
}

async function recordUserMgmtTest(label, operation, expected, run) {
  await seedUserManagementFixtures(); // reset to a clean baseline before every test
  const actual = await run();
  results.push({ name: label, operation, expected, actual, pass: actual === expected });
}

function newStudentProfilePayload(overrides = {}) {
  return {
    uid: NEW_STUDENT_UID,
    name: 'Brand New Student',
    email: 'brand-new-student@example.com',
    role: 'student',
    isActive: true,
    mustChangePassword: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

async function main() {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-learnly-rules-test',
    firestore: { rules, host: '127.0.0.1', port: 8180 },
  });

  // --- Sanity controls (not part of the requested table, but prove the harness itself works) ---
  await seedStudentDoc();
  const ownReadCtx = testEnv.authenticatedContext(STUDENT_UID);
  await assertSucceeds(getDoc(doc(ownReadCtx.firestore(), 'users', STUDENT_UID)));
  const otherReadCtx = testEnv.authenticatedContext(OTHER_UID);
  await assertFails(getDoc(doc(otherReadCtx.firestore(), 'users', STUDENT_UID)));

  // --- The requested users/{uid} test matrix ---
  await record('Test 1', 'role: student → admin', 'DENIED', () => attemptAsStudent({ role: 'admin' }));
  await record('Test 2', 'isActive: true → false', 'DENIED', () => attemptAsStudent({ isActive: false }));
  await record('Test 3', 'email → attacker@example.com', 'DENIED', () => attemptAsStudent({ email: 'attacker@example.com' }));
  await record('Test 4', 'uid → forged-uid', 'DENIED', () => attemptAsStudent({ uid: 'forged-uid' }));
  await record('Test 5', 'mustChangePassword: true → false (only)', 'ALLOWED', () => attemptAsStudent({ mustChangePassword: false }));
  // Milestone 11 (P2-01) — this previously asserted ALLOWED, which was a stale
  // test expectation, not a rule bug: the self-service allowlist
  // (hasOnly(['mustChangePassword','lastLoginAt','updatedAt'])) has never
  // included `name`, going back to Milestone 3. No app code anywhere ever
  // attempts a self-service name update — students cannot edit their own
  // name; only an admin can, via the separate admin-update rule above (M9).
  // Both StudentProfilePage.tsx (web) and profile.tsx (mobile) are read-only
  // displays with zero updateDoc/setDoc calls. Correcting the expectation to
  // match the rule's real, intended, more-restrictive behavior — per M10's
  // own explicit instruction to fix the test rather than weaken the rule.
  await record('Also', 'name → "New Name" (only) — students cannot self-edit name (admin-only, see M9)', 'DENIED', () => attemptAsStudent({ name: 'New Name' }));
  await record('Also', 'updatedAt → now (only)', 'ALLOWED', () => attemptAsStudent({ updatedAt: new Date() }));
  await record('Also', 'lastLoginAt → now (only)', 'ALLOWED', () => attemptAsStudent({ lastLoginAt: new Date() }));

  // --- Milestone 6.1: courses/sessions — Spark/₹0 direct-write authorization matrix ---
  const adminCtx = testEnv.authenticatedContext(ADMIN_UID, { admin: true });
  const studentCtx = testEnv.authenticatedContext(STUDENT_UID);
  const impostorCtx = testEnv.authenticatedContext(IMPOSTOR_UID); // no admin claim, despite Firestore role: 'admin'
  const unauthCtx = testEnv.unauthenticatedContext();

  // === ADMIN — reads ===
  await recordCourseTest('Admin 1', 'admin read published course', 'ALLOWED', () =>
    attemptRead(adminCtx, 'courses', PUBLISHED_COURSE_ID));
  await recordCourseTest('Admin 2', 'admin read draft course', 'ALLOWED', () =>
    attemptRead(adminCtx, 'courses', UNPUBLISHED_COURSE_ID));
  await recordCourseTest('Admin 3', 'admin read archived course', 'ALLOWED', () =>
    attemptRead(adminCtx, 'courses', ARCHIVED_COURSE_ID));
  await recordCourseTest('Admin 4', 'admin read unpublished session', 'ALLOWED', () =>
    attemptRead(adminCtx, 'courses', PUBLISHED_COURSE_ID, 'sessions', UNPUBLISHED_SESSION_ID));

  // === ADMIN — course writes ===
  await recordCourseTest('Admin 5', 'admin create course (valid)', 'ALLOWED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload()));
  await recordCourseTest('Admin 6', 'admin update course (editable fields)', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], { title: 'Updated Title', updatedAt: serverTimestamp() }));
  await recordCourseTest('Admin 7', 'admin publish course', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', UNPUBLISHED_COURSE_ID], { isPublished: true, updatedAt: serverTimestamp() }));
  await recordCourseTest('Admin 8', 'admin unpublish course', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], { isPublished: false, updatedAt: serverTimestamp() }));
  await recordCourseTest('Admin 9', 'admin archive course', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], {
      archivedAt: serverTimestamp(), isPublished: false, updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Admin 10', 'admin restore course', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', ARCHIVED_COURSE_ID], { archivedAt: null, updatedAt: serverTimestamp() }));
  await recordCourseTest('Admin 11', 'admin delete course', 'ALLOWED', () =>
    attemptDelete(adminCtx, ['courses', PUBLISHED_COURSE_ID]));

  // === ADMIN — session writes ===
  await recordCourseTest('Admin 12', 'admin create session (valid)', 'ALLOWED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID)));
  await recordCourseTest('Admin 13', 'admin update session', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID], {
      title: 'Updated Session', updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Admin 14', 'admin publish session', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', UNPUBLISHED_SESSION_ID], {
      isPublished: true, updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Admin 15', 'admin unpublish session', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID], {
      isPublished: false, updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Admin 16', 'admin delete session', 'ALLOWED', () =>
    attemptDelete(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID]));

  // === ADMIN — reorder (writeBatch equivalent: N independent per-doc updates, each touching only sessionNumber+updatedAt) ===
  await seedCoursesAndSessions();
  const reversedOrder = [...REORDER_SESSION_IDS].reverse();
  let reorderAllowed = 'ALLOWED';
  try {
    await Promise.all(
      reversedOrder.map((sessionId, index) =>
        updateDoc(doc(adminCtx.firestore(), 'courses', REORDER_COURSE_ID, 'sessions', sessionId), {
          sessionNumber: index + 1,
          updatedAt: serverTimestamp(),
        }),
      ),
    );
  } catch {
    reorderAllowed = 'DENIED';
  }
  results.push({ name: 'Admin 17', operation: 'admin reorder sessions', expected: 'ALLOWED', actual: reorderAllowed, pass: reorderAllowed === 'ALLOWED' });

  // Verify the renumbering actually landed correctly (1..N matching the new order) —
  // read back via a rules-bypassing context, same verification style as the
  // Cloud Functions test suite used for the pre-migration reorderSessions.
  let renumberedCorrectly = false;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const snap = await getDocs(collection(context.firestore(), 'courses', REORDER_COURSE_ID, 'sessions'));
    const byId = new Map(snap.docs.map((d) => [d.id, d.data().sessionNumber]));
    renumberedCorrectly = reversedOrder.every((id, index) => byId.get(id) === index + 1);
  });
  results.push({
    name: 'Admin 18', operation: 'reorder renumbers sessionNumber to match new order exactly',
    expected: 'ALLOWED', actual: renumberedCorrectly ? 'ALLOWED' : 'DENIED', pass: renumberedCorrectly,
  });

  // --- Course image / session notes-resource fields (this milestone) ---
  await recordCourseTest('Admin 19', 'admin create course with https thumbnailUrl', 'ALLOWED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload({ thumbnailUrl: 'https://drive.google.com/uc?export=view&id=abc123' })));
  await recordCourseTest('Admin 20', 'admin create course with empty thumbnailUrl (no image)', 'ALLOWED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload({ thumbnailUrl: '' })));
  await recordCourseTest('Admin 21', 'admin create session with https notesUrl', 'ALLOWED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID, { notesUrl: 'https://drive.google.com/file/d/abc123/view' })));
  await recordCourseTest('Admin 22', 'admin create session with no notesUrl field at all', 'ALLOWED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID)));
  await recordCourseTest('Admin 23', 'admin update session notesUrl to empty (clear it)', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID], { notesUrl: '', updatedAt: serverTimestamp() }));

  // === STUDENT — reads ===
  await recordCourseTest('Student 1', 'student read published course', 'ALLOWED', () =>
    attemptRead(studentCtx, 'courses', PUBLISHED_COURSE_ID));
  await recordCourseTest('Student 2', 'student read draft course', 'DENIED', () =>
    attemptRead(studentCtx, 'courses', UNPUBLISHED_COURSE_ID));
  await recordCourseTest('Student 3', 'student read archived course', 'DENIED', () =>
    attemptRead(studentCtx, 'courses', ARCHIVED_COURSE_ID));
  await recordCourseTest('Student 4', 'student read published session', 'ALLOWED', () =>
    attemptRead(studentCtx, 'courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID));

  // A session's notesUrl is just another field on the same document rules
  // already gate as a whole — this confirms it actually flows through to a
  // student who CAN read the session (not just that the read itself is
  // allowed), matching the product requirement "students only see resources
  // for sessions they can access."
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), 'courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID),
      { notesUrl: 'https://drive.google.com/file/d/xyz789/view' },
      { merge: true },
    );
  });
  let notesUrlValue = null;
  try {
    const snap = await getDoc(doc(studentCtx.firestore(), 'courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID));
    notesUrlValue = snap.data()?.notesUrl ?? null;
  } catch {
    notesUrlValue = null;
  }
  results.push({
    name: 'Student 4b', operation: 'notesUrl value is present when reading an accessible published session',
    expected: 'ALLOWED', actual: notesUrlValue === 'https://drive.google.com/file/d/xyz789/view' ? 'ALLOWED' : 'DENIED',
    pass: notesUrlValue === 'https://drive.google.com/file/d/xyz789/view',
  });
  await recordCourseTest('Student 5', 'student read unpublished session', 'DENIED', () =>
    attemptRead(studentCtx, 'courses', PUBLISHED_COURSE_ID, 'sessions', UNPUBLISHED_SESSION_ID));

  // === STUDENT — writes (all must be denied) ===
  await recordCourseTest('Student 6', 'student create course', 'DENIED', () =>
    attemptCreate(studentCtx, ['courses'], newCoursePayload({ createdBy: STUDENT_UID })));
  await recordCourseTest('Student 7', 'student update course', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', PUBLISHED_COURSE_ID], { title: 'Hacked', updatedAt: serverTimestamp() }));
  await recordCourseTest('Student 8', 'student delete course', 'DENIED', () =>
    attemptDelete(studentCtx, ['courses', PUBLISHED_COURSE_ID]));
  await recordCourseTest('Student 9', 'student publish course', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', UNPUBLISHED_COURSE_ID], { isPublished: true, updatedAt: serverTimestamp() }));
  await recordCourseTest('Student 10', 'student archive course', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', PUBLISHED_COURSE_ID], {
      archivedAt: serverTimestamp(), isPublished: false, updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Student 11', 'student restore course', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', ARCHIVED_COURSE_ID], { archivedAt: null, updatedAt: serverTimestamp() }));
  await recordCourseTest('Student 12', 'student create session', 'DENIED', () =>
    attemptCreate(studentCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID, { createdBy: STUDENT_UID })));
  await recordCourseTest('Student 13', 'student update session', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID], {
      title: 'Hacked', updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Student 14', 'student delete session', 'DENIED', () =>
    attemptDelete(studentCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID]));
  await recordCourseTest('Student 15', 'student publish session', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', UNPUBLISHED_SESSION_ID], {
      isPublished: true, updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Student 16', 'student reorder sessions', 'DENIED', () =>
    attemptUpdate(studentCtx, ['courses', REORDER_COURSE_ID, 'sessions', REORDER_SESSION_IDS[0]], {
      sessionNumber: 99, updatedAt: serverTimestamp(),
    }));

  // === UNAUTHENTICATED ===
  await recordCourseTest('Unauth 1', 'unauthenticated read published course', 'DENIED', () =>
    attemptRead(unauthCtx, 'courses', PUBLISHED_COURSE_ID));
  await recordCourseTest('Unauth 2', 'unauthenticated read published session', 'DENIED', () =>
    attemptRead(unauthCtx, 'courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID));
  await recordCourseTest('Unauth 3', 'unauthenticated create course', 'DENIED', () =>
    attemptCreate(unauthCtx, ['courses'], newCoursePayload({ createdBy: 'nobody' })));
  await recordCourseTest('Unauth 4', 'unauthenticated update course', 'DENIED', () =>
    attemptUpdate(unauthCtx, ['courses', PUBLISHED_COURSE_ID], { title: 'Hacked', updatedAt: serverTimestamp() }));
  await recordCourseTest('Unauth 5', 'unauthenticated delete course', 'DENIED', () =>
    attemptDelete(unauthCtx, ['courses', PUBLISHED_COURSE_ID]));
  await recordCourseTest('Unauth 6', 'unauthenticated create session', 'DENIED', () =>
    attemptCreate(unauthCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID, { createdBy: 'nobody' })));

  // === SECURITY ATTACK TESTS ===
  await recordCourseTest('Attack 1', 'role == "admin" in Firestore but no custom claim → create course', 'DENIED', () =>
    attemptCreate(impostorCtx, ['courses'], newCoursePayload({ createdBy: IMPOSTOR_UID })));
  await recordCourseTest('Attack 2', 'unexpected field injected into course create', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload({ admin: true })));
  await recordCourseTest('Attack 3', 'admin update tries to change createdBy', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], { createdBy: ADMIN_UID + '-forged', updatedAt: serverTimestamp() }));
  await recordCourseTest('Attack 4', 'admin update tries to change createdAt', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await recordCourseTest('Attack 5', 'malicious fixed (non-server) updatedAt timestamp', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], { title: 'X', updatedAt: new Date('2099-01-01') }));
  await recordCourseTest('Attack 6', 'session create with mismatched courseId path/field', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload('some-other-course-id')));
  await recordCourseTest('Attack 7', 'session create with garbage youtubeVideoId', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID, { youtubeVideoId: 'not-a-real-id' })));
  await recordCourseTest('Attack 8', 'cannot publish an already-archived course', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', ARCHIVED_COURSE_ID], { isPublished: true, updatedAt: serverTimestamp() }));
  await recordCourseTest('Attack 9', 'cannot create archived+published in one write', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload({ archivedAt: serverTimestamp(), isPublished: true })));
  await recordCourseTest('Attack 10', 'archive write cannot leave isPublished true', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], {
      archivedAt: serverTimestamp(), isPublished: true, updatedAt: serverTimestamp(),
    }));
  await recordCourseTest('Attack 11', 'course create with javascript: thumbnailUrl', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload({ thumbnailUrl: 'javascript:alert(1)' })));
  await recordCourseTest('Attack 12', 'course update with data: thumbnailUrl', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID], { thumbnailUrl: 'data:text/html,<script>alert(1)</script>', updatedAt: serverTimestamp() }));
  await recordCourseTest('Attack 13', 'course create with non-https (http://) thumbnailUrl', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses'], newCoursePayload({ thumbnailUrl: 'http://example.com/thumb.jpg' })));
  await recordCourseTest('Attack 14', 'session create with javascript: notesUrl', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID, { notesUrl: 'javascript:alert(1)' })));
  await recordCourseTest('Attack 15', 'session update with file: notesUrl', 'DENIED', () =>
    attemptUpdate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions', PUBLISHED_SESSION_ID], { notesUrl: 'file:///etc/passwd', updatedAt: serverTimestamp() }));
  await recordCourseTest('Attack 16', 'session create with blob: notesUrl', 'DENIED', () =>
    attemptCreate(adminCtx, ['courses', PUBLISHED_COURSE_ID, 'sessions'], newSessionPayload(PUBLISHED_COURSE_ID, { notesUrl: 'blob:https://evil.example/xyz' })));

  // --- Milestone 5: users/{uid}/progress/{courseId} test matrix (unchanged by the Spark migration) ---
  const otherCtx = testEnv.authenticatedContext(OTHER_UID);

  await recordProgressTest('Progress 1', 'owner read own progress', 'ALLOWED', () =>
    attemptRead(studentCtx, 'users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID));
  await recordProgressTest('Progress 2', 'owner write own progress', 'ALLOWED', () =>
    // Milestone 11 — updatedAt via serverTimestamp(), matching
    // progressQueries.ts's real markSessionComplete()/setLastSession() calls
    // exactly (both always use serverTimestamp(), never a plain client Date).
    attemptSet(studentCtx, ['users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID], {
      completed: ['session-1', 'session-2'],
      lastSessionId: 'session-2',
      updatedAt: serverTimestamp(),
    }));
  await recordProgressTest('Progress 3', 'other user read owner\'s progress', 'DENIED', () =>
    attemptRead(otherCtx, 'users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID));
  await recordProgressTest('Progress 4', 'other user write owner\'s progress', 'DENIED', () =>
    attemptSet(otherCtx, ['users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID], { completed: ['hacked'] }));
  await recordProgressTest('Progress 5', 'unauthenticated read owner\'s progress', 'DENIED', () =>
    attemptRead(unauthCtx, 'users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID));

  // --- Milestone 11 (P2-02) — progress field validation, matching the real
  // partial-merge call patterns exactly (see firestore.rules's own comment) ---
  // Deliberately a BRAND-NEW, never-seeded courseId (not PROGRESS_COURSE_ID,
  // which recordProgressTest's seedProgressDoc() always pre-populates with a
  // `completed` field) — this is the real setLastSession()-before-any-
  // completion scenario: the resulting document genuinely has no `completed`
  // field at all, and the rule must still allow it.
  results.push({
    name: 'Progress 6', operation: "owner writes ONLY lastSessionId+updatedAt on a BRAND-NEW course doc (setLastSession's real shape, no completed field exists anywhere)", expected: 'ALLOWED',
    actual: await attemptSet(studentCtx, ['users', STUDENT_UID, 'progress', 'brand-new-course-id'], {
      lastSessionId: 'session-3', updatedAt: serverTimestamp(),
    }),
  });
  results[results.length - 1].pass = results[results.length - 1].actual === results[results.length - 1].expected;
  await recordProgressTest('Progress 7', 'owner tries to inject an unexpected field', 'DENIED', () =>
    attemptSet(studentCtx, ['users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID], {
      completed: ['session-1'], lastSessionId: 'session-1', updatedAt: serverTimestamp(), isAdmin: true,
    }));
  await recordProgressTest('Progress 8', 'owner writes completed as a non-list (string)', 'DENIED', () =>
    attemptSet(studentCtx, ['users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID], {
      completed: 'not-a-list', lastSessionId: 'session-1', updatedAt: serverTimestamp(),
    }));
  await recordProgressTest('Progress 9', 'owner writes a forged (non-server) updatedAt timestamp', 'DENIED', () =>
    attemptSet(studentCtx, ['users', STUDENT_UID, 'progress', PROGRESS_COURSE_ID], {
      completed: ['session-1'], lastSessionId: 'session-1', updatedAt: new Date('2099-01-01'),
    }));

  // === MILESTONE 9 — STUDENT MANAGEMENT ===

  // --- Admin: read ---
  await recordUserMgmtTest('UserMgmt Admin 1', 'admin read a student profile', 'ALLOWED', () =>
    attemptRead(adminCtx, 'users', MANAGED_STUDENT_UID));
  await recordUserMgmtTest('UserMgmt Admin 2', 'admin lists all students (collection query)', 'ALLOWED', async () => {
    try {
      const snap = await getDocs(query(collection(adminCtx.firestore(), 'users'), where('role', '==', 'student')));
      return snap.size >= 1 ? 'ALLOWED' : 'DENIED';
    } catch {
      return 'DENIED';
    }
  });

  // --- Admin: safe update ---
  await recordUserMgmtTest('UserMgmt Admin 3', 'admin edits student name/phone', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { name: 'Updated Name', phone: '1112223333', updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Admin 4', 'admin deactivates a student', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { isActive: false, updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Admin 5', 'admin reactivates a student', 'ALLOWED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { isActive: true, updatedAt: serverTimestamp() }));

  // --- Admin: protected-field modification denied ---
  await recordUserMgmtTest('UserMgmt Admin 6', 'admin tries to change a student\'s uid', 'DENIED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { uid: 'forged', updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Admin 7', 'admin tries to change a student\'s email', 'DENIED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { email: 'hacked@example.com', updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Admin 8', 'admin tries to promote a student to admin', 'DENIED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { role: 'admin', updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Admin 9', 'admin tries to change a student\'s createdAt', 'DENIED', () =>
    attemptUpdate(adminCtx, ['users', MANAGED_STUDENT_UID], { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));

  // --- Admin self-protection (rules-enforced, not just UI) ---
  await recordUserMgmtTest('UserMgmt Admin 10', 'admin tries to deactivate THEMSELVES via the admin-update path', 'DENIED', () =>
    attemptUpdate(adminCtx, ['users', ADMIN_UID], { isActive: false, updatedAt: serverTimestamp() }));

  // --- Admin: create the Firestore profile after the Auth account exists ---
  await recordUserMgmtTest('UserMgmt Admin 11', 'admin creates a new student profile', 'ALLOWED', () =>
    attemptSet(adminCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload()));
  await recordUserMgmtTest('UserMgmt Admin 12', 'admin cannot create a profile with role: admin', 'DENIED', () =>
    attemptSet(adminCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload({ role: 'admin' })));
  await recordUserMgmtTest('UserMgmt Admin 13', 'admin cannot create a profile with mismatched uid (path vs field)', 'DENIED', () =>
    attemptSet(adminCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload({ uid: 'someone-else' })));
  await recordUserMgmtTest('UserMgmt Admin 14', 'admin cannot create a profile pre-deactivated (isActive: false)', 'DENIED', () =>
    attemptSet(adminCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload({ isActive: false })));
  await recordUserMgmtTest('UserMgmt Admin 15', 'admin cannot inject an unexpected field on create', 'DENIED', () =>
    attemptSet(adminCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload({ isSuperAdmin: true })));

  // --- Student: cannot manage other students ---
  await recordUserMgmtTest('UserMgmt Student 1', 'student reads their own profile', 'ALLOWED', () =>
    attemptRead(studentCtx, 'users', STUDENT_UID));
  await recordUserMgmtTest('UserMgmt Student 2', 'student reads ANOTHER student\'s profile', 'DENIED', () =>
    attemptRead(studentCtx, 'users', MANAGED_STUDENT_UID));
  await recordUserMgmtTest('UserMgmt Student 3', 'student lists all students (collection query)', 'DENIED', async () => {
    try {
      const snap = await getDocs(query(collection(studentCtx.firestore(), 'users'), where('role', '==', 'student')));
      // A student's own doc might legitimately be included by Firestore's
      // per-document rule check (their own doc always passes the self-read
      // rule) — DENIED here means the QUERY as a whole failed outright
      // (rules-unit-testing throws on any listed doc failing its own check),
      // which is what actually happens: MANAGED_STUDENT_UID's doc in the
      // result set is not this student's own, so the whole list is rejected.
      return snap.size >= 1 ? 'ALLOWED' : 'DENIED';
    } catch {
      return 'DENIED';
    }
  });
  await recordUserMgmtTest('UserMgmt Student 4', 'student updates ANOTHER student\'s isActive', 'DENIED', () =>
    attemptUpdate(studentCtx, ['users', MANAGED_STUDENT_UID], { isActive: false, updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Student 5', 'student updates ANOTHER student\'s name', 'DENIED', () =>
    attemptUpdate(studentCtx, ['users', MANAGED_STUDENT_UID], { name: 'Hacked', updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Student 6', 'student creates a new user profile', 'DENIED', () =>
    attemptSet(studentCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload()));
  await recordUserMgmtTest('UserMgmt Student 7', 'student deletes another student\'s profile', 'DENIED', () =>
    attemptDelete(studentCtx, ['users', MANAGED_STUDENT_UID]));
  await recordUserMgmtTest('UserMgmt Student 8', 'admin deletes a student profile (delete always false)', 'DENIED', () =>
    attemptDelete(adminCtx, ['users', MANAGED_STUDENT_UID]));

  // --- Unauthenticated ---
  await recordUserMgmtTest('UserMgmt Unauth 1', 'unauthenticated reads a student profile', 'DENIED', () =>
    attemptRead(unauthCtx, 'users', MANAGED_STUDENT_UID));
  await recordUserMgmtTest('UserMgmt Unauth 2', 'unauthenticated updates a student profile', 'DENIED', () =>
    attemptUpdate(unauthCtx, ['users', MANAGED_STUDENT_UID], { isActive: false, updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Unauth 3', 'unauthenticated creates a student profile', 'DENIED', () =>
    attemptSet(unauthCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload()));

  // --- Attack: fake-role impostor (Firestore role:'admin', no real claim) ---
  await recordUserMgmtTest('UserMgmt Attack 1', 'fake-role impostor reads another student\'s profile', 'DENIED', () =>
    attemptRead(impostorCtx, 'users', MANAGED_STUDENT_UID));
  await recordUserMgmtTest('UserMgmt Attack 2', 'fake-role impostor updates another student\'s isActive', 'DENIED', () =>
    attemptUpdate(impostorCtx, ['users', MANAGED_STUDENT_UID], { isActive: false, updatedAt: serverTimestamp() }));
  await recordUserMgmtTest('UserMgmt Attack 3', 'fake-role impostor creates a student profile', 'DENIED', () =>
    attemptSet(impostorCtx, ['users', NEW_STUDENT_UID], newStudentProfilePayload()));

  // === MILESTONE 11 (P1-01 remediation, P2-07 coverage) ===
  // Proves the exact scenario the M10 audit demanded: an ALREADY-authenticated
  // student (valid token, no reload, no sign-out/in) loses Firestore-level
  // access the moment their profile's isActive flips to false — not just at
  // their next login. Uses a dedicated fixture, independent of every other
  // test's seeded state, and toggles isActive directly (bypassing rules, like
  // an admin's real update would do) between each read/write attempt using
  // the SAME long-lived authenticated context throughout — this is the point:
  // the context itself never changes, only the underlying profile document does.
  const ACTIVE_TOGGLE_UID = 'active-toggle-student-uid';
  const TOGGLE_COURSE_ID = 'active-toggle-course';
  const TOGGLE_SESSION_ID = 'active-toggle-session';
  const toggleCtx = testEnv.authenticatedContext(ACTIVE_TOGGLE_UID);

  async function setToggleStudentActive(isActive) {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users', ACTIVE_TOGGLE_UID), {
        uid: ACTIVE_TOGGLE_UID, name: 'Toggle Student', email: 'toggle-student@example.com',
        role: 'student', isActive, mustChangePassword: false,
        createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-01-01T00:00:00Z'),
      });
    });
  }

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'courses', TOGGLE_COURSE_ID), makeCourse({ isPublished: true }));
    await setDoc(
      doc(firestore, 'courses', TOGGLE_COURSE_ID, 'sessions', TOGGLE_SESSION_ID),
      makeSession(TOGGLE_COURSE_ID, { isPublished: true, sessionNumber: 1 }),
    );
    await setDoc(doc(firestore, 'users', ACTIVE_TOGGLE_UID, 'progress', TOGGLE_COURSE_ID), {
      completed: ['some-session'], lastSessionId: 'some-session', updatedAt: new Date('2026-01-01T00:00:00Z'),
    });
  });

  // --- Step 1-3: while ACTIVE, everything a student should be able to do works ---
  await setToggleStudentActive(true);
  results.push({
    name: 'Deactivation 1', operation: 'active student reads published course', expected: 'ALLOWED',
    actual: await attemptRead(toggleCtx, 'courses', TOGGLE_COURSE_ID),
  });
  results.push({
    name: 'Deactivation 2', operation: 'active student reads published session', expected: 'ALLOWED',
    actual: await attemptRead(toggleCtx, 'courses', TOGGLE_COURSE_ID, 'sessions', TOGGLE_SESSION_ID),
  });
  results.push({
    name: 'Deactivation 3', operation: 'active student reads own progress', expected: 'ALLOWED',
    actual: await attemptRead(toggleCtx, 'users', ACTIVE_TOGGLE_UID, 'progress', TOGGLE_COURSE_ID),
  });
  results.push({
    name: 'Deactivation 4', operation: 'active student writes own progress', expected: 'ALLOWED',
    // serverTimestamp() — matching progressQueries.ts's real calls (see P2-02);
    // a plain client Date is correctly rejected by the M11 field-validation rule.
    actual: await attemptSet(toggleCtx, ['users', ACTIVE_TOGGLE_UID, 'progress', TOGGLE_COURSE_ID], {
      completed: ['some-session', 'another-session'], lastSessionId: 'another-session', updatedAt: serverTimestamp(),
    }),
  });

  // --- Step 4-7: deactivate WITHOUT touching toggleCtx at all — same token,
  // same session, exactly what an already-open browser tab would still have ---
  await setToggleStudentActive(false);
  results.push({
    name: 'Deactivation 5', operation: 'DEACTIVATED student (same session, no reload) reads published course', expected: 'DENIED',
    actual: await attemptRead(toggleCtx, 'courses', TOGGLE_COURSE_ID),
  });
  results.push({
    name: 'Deactivation 6', operation: 'DEACTIVATED student (same session, no reload) reads published session', expected: 'DENIED',
    actual: await attemptRead(toggleCtx, 'courses', TOGGLE_COURSE_ID, 'sessions', TOGGLE_SESSION_ID),
  });
  results.push({
    name: 'Deactivation 7', operation: 'DEACTIVATED student (same session, no reload) reads own progress', expected: 'DENIED',
    actual: await attemptRead(toggleCtx, 'users', ACTIVE_TOGGLE_UID, 'progress', TOGGLE_COURSE_ID),
  });
  results.push({
    name: 'Deactivation 8', operation: 'DEACTIVATED student (same session, no reload) writes own progress', expected: 'DENIED',
    // Otherwise-well-formed write (serverTimestamp(), matching real usage) —
    // isolates the denial reason to isActiveUser() specifically, not a
    // field-validation rejection that would also deny it for an unrelated reason.
    actual: await attemptSet(toggleCtx, ['users', ACTIVE_TOGGLE_UID, 'progress', TOGGLE_COURSE_ID], {
      completed: ['hacked'], lastSessionId: 'hacked', updatedAt: serverTimestamp(),
    }),
  });

  // --- Step 8: admin access is completely unaffected by this student's state ---
  results.push({
    name: 'Deactivation 9', operation: 'admin still reads the course regardless of this (unrelated) student\'s isActive', expected: 'ALLOWED',
    actual: await attemptRead(adminCtx, 'courses', TOGGLE_COURSE_ID),
  });

  // --- Step 9-10: reactivation restores access immediately, same session ---
  await setToggleStudentActive(true);
  results.push({
    name: 'Deactivation 10', operation: 'REACTIVATED student (same session) reads published course again', expected: 'ALLOWED',
    actual: await attemptRead(toggleCtx, 'courses', TOGGLE_COURSE_ID),
  });
  results.push({
    name: 'Deactivation 11', operation: 'REACTIVATED student (same session) reads own progress again', expected: 'ALLOWED',
    actual: await attemptRead(toggleCtx, 'users', ACTIVE_TOGGLE_UID, 'progress', TOGGLE_COURSE_ID),
  });

  for (const r of results.slice(-11)) r.pass = r.actual === r.expected;

  await testEnv.cleanup();

  const rows = results.map((r) => ({
    Test: r.name,
    Operation: r.operation,
    Expected: r.expected,
    Actual: r.actual,
    Result: r.pass ? 'PASS' : 'FAIL',
  }));
  console.table(rows);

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
