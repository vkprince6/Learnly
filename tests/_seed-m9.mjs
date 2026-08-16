import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import admin from 'firebase-admin';

const PROJECT_ID = 'learnly-codeboosters';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8180';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9199';
admin.initializeApp({ projectId: PROJECT_ID });
const authAdmin = admin.auth();

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules, host: '127.0.0.1', port: 8180 } });

async function upsertUser({ email, password, role, admin: isAdmin }) {
  let user;
  try { user = await authAdmin.getUserByEmail(email); } catch { user = await authAdmin.createUser({ email, password, emailVerified: true }); }
  await authAdmin.setCustomUserClaims(user.uid, isAdmin ? { admin: true } : {});
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', user.uid), {
      uid: user.uid, name: email.split('@')[0], email, role, isActive: true, mustChangePassword: false,
      createdAt: new Date(), updatedAt: new Date(),
    });
  });
  return user.uid;
}

await upsertUser({ email: 'm9-admin@learnly.test', password: 'Password123!', role: 'admin', admin: true });
await upsertUser({ email: 'm9-existing-student@learnly.test', password: 'Password123!', role: 'student', admin: false });

await testEnv.cleanup();
console.log('Seeded M9 admin + existing-student fixtures.');
