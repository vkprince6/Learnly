// Dev tool: seeds one published course with 3 published sessions into the LOCAL
// Firestore emulator, for testing the Courses/Home/Course-detail/Session-player
// screens against realistic data without touching the real project.
//
// Uses @firebase/rules-unit-testing's rules-bypass context to write, since the real
// firestore.rules correctly deny course/session writes to every ordinary client
// (including this script, if it connected as a normal client) — same mechanism the
// automated rules tests use to seed fixtures.
//
// Usage:
//   1. Start the emulators (kept running, not the one-shot `emulators:exec`):
//        pnpm exec firebase emulators:start --project learnly-codeboosters --only firestore,auth
//   2. In another terminal, run this script:
//        node tests/seed-emulator-courses.mjs
//   3. Point the app at the emulator and start it:
//        EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true npx expo start --web
//   4. Sign in as any emulator-seeded user (see tests/firestore.rules.test.mjs or
//      Milestone 3's console steps for creating one) to browse the seeded course.
//
// This writes only to 127.0.0.1 emulator ports — never the real project.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

// Must match the real firebaseConfig.projectId (.env) — the emulator partitions data
// by project ID, so the app (pointed at the emulator but keeping its real projectId)
// only sees data seeded under this same ID.
const PROJECT_ID = 'learnly-codeboosters';
const COURSE_ID = 'demo-cloud-foundations';

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { rules, host: '127.0.0.1', port: 8180 },
});

const now = new Date();

const sessions = [
  {
    id: 'session-1',
    sessionNumber: 1,
    title: 'How the cloud actually works',
    description: 'A clear starting point for understanding regions, availability zones, and the invisible systems behind everyday apps.',
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    duration: '38 min',
    objectives: ['Understand the core cloud mental model', 'Separate regions from availability zones', 'Describe a request lifecycle'],
    notes: 'Keep this session handy as a reference when the vocabulary gets dense.',
  },
  {
    id: 'session-2',
    sessionNumber: 2,
    title: 'Compute: from servers to containers',
    description: 'Explore the trade-offs between virtual machines, containers, and managed compute.',
    youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    duration: '44 min',
    objectives: ['Compare compute primitives', 'Choose a runtime for a product', 'Understand scaling boundaries'],
    notes: 'The key is choosing the smallest useful abstraction for the problem.',
  },
  {
    id: 'session-3',
    sessionNumber: 3,
    title: 'Storage that survives',
    description: 'Learn how object, block, and file storage differ and when each one belongs in a system.',
    youtubeUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    duration: '41 min',
    objectives: ['Recognize storage categories', 'Map durability to product needs', 'Avoid accidental coupling'],
    notes: 'Use the three-question storage checklist in your next architecture review.',
  },
];

await testEnv.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore();
  await setDoc(doc(db, 'courses', COURSE_ID), {
    title: 'Cloud Systems, Explained',
    description: 'Build the mental models behind modern cloud infrastructure, from the first request to a resilient production system.',
    thumbnailUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa',
    category: 'Cloud engineering',
    instructor: 'Avery Morgan',
    isPublished: true,
    createdAt: now,
    updatedAt: now,
    createdBy: 'seed-script',
  });

  for (const { id, ...data } of sessions) {
    await setDoc(doc(db, 'courses', COURSE_ID, 'sessions', id), {
      ...data,
      courseId: COURSE_ID,
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      createdBy: 'seed-script',
    });
  }
});

await testEnv.cleanup();
console.log(`Seeded course "${COURSE_ID}" with ${sessions.length} sessions into the local emulator.`);
