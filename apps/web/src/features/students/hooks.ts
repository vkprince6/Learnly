import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminGetStudent,
  adminListStudents,
  createStudentAuthAccount,
  createStudentAuthAccountWithResetEmail,
  createStudentProfileDoc,
  mapAuthError,
  setStudentActive,
  studentKeys,
  updateStudentProfile,
  type ValidatedStudentRow,
} from '@workspace/shared';
import { auth, db, isUsingFirebaseEmulator } from '@/lib/firebase';
import { firebaseConfig } from '@/lib/firebaseConfig';

// Secondary Firebase App instances (see adminAccountCreation.ts) don't
// inherit the primary instance's connectAuthEmulator() call — without
// explicitly passing this through, an emulator-mode dev/test session would
// have every account-creation call silently escape the emulator and hit the
// real Firebase project instead. Always undefined in production.
const EMULATOR_AUTH_HOST = isUsingFirebaseEmulator ? 'http://127.0.0.1:9199' : undefined;

// Milestone 9 — thin React Query bindings around @workspace/shared's
// student-management functions, following the exact same pattern
// features/courses/hooks.ts and features/sessions/hooks.ts already
// established: shared package owns the Firestore/Auth logic and takes `db`/
// config as parameters; this file just binds them to this app's own
// instances and wires up cache invalidation.

export function useStudents() {
  return useQuery({ queryKey: studentKeys.all, queryFn: () => adminListStudents(db) });
}

export function useStudent(uid: string | undefined) {
  return useQuery({
    queryKey: studentKeys.detail(uid ?? ''),
    queryFn: () => adminGetStudent(db, uid as string),
    enabled: !!uid,
  });
}

export function useUpdateStudent(uid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: { name?: string; phone?: string }) => updateStudentProfile(db, uid, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.all });
      queryClient.invalidateQueries({ queryKey: studentKeys.detail(uid) });
    },
  });
}

export function useSetStudentActive(uid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (isActive: boolean) => setStudentActive(db, uid, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.all });
      queryClient.invalidateQueries({ queryKey: studentKeys.detail(uid) });
    },
  });
}

export interface CreateStudentInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

/** Single-student creation: admin-chosen temporary password →
 * mustChangePassword: true, exactly matching the M9 approval doc's design
 * (reuses the already-built, already-tested forced-change flow). */
export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateStudentInput) => {
      const email = input.email.trim().toLowerCase();
      const name = input.name.trim();
      const phone = input.phone?.trim() || undefined;
      const { uid } = await createStudentAuthAccount(firebaseConfig, email, input.password, EMULATOR_AUTH_HOST);
      await createStudentProfileDoc(db, uid, { name, email, phone, mustChangePassword: true });
      return uid;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studentKeys.all }),
  });
}

export interface ImportRowResult {
  row: number;
  name: string;
  email: string;
  outcome: 'success' | 'failed';
  reason?: string;
}

/**
 * Sequential bulk creation — NOT true server-side bulk provisioning (see the
 * M9 approval doc's own honest caveat: this is a loop of individual client
 * API calls, the only thing achievable without an Admin SDK/Cloud Function).
 * Each row gets a random, immediately-discarded password + an emailed
 * password-reset link (see adminAccountCreation.ts) — mustChangePassword
 * stays false since these accounts are never given a password anyone needs
 * to change. Continues past individual row failures rather than aborting the
 * whole import, and reports each row's real outcome — never claims success
 * for a row that failed.
 */
export async function importValidatedStudents(
  rows: ValidatedStudentRow[],
  onProgress: (completed: number, total: number) => void,
): Promise<ImportRowResult[]> {
  const results: ImportRowResult[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const { uid } = await createStudentAuthAccountWithResetEmail(firebaseConfig, auth, row.normalizedEmail, EMULATOR_AUTH_HOST);
      await createStudentProfileDoc(db, uid, {
        name: row.name,
        email: row.normalizedEmail,
        phone: row.phone || undefined,
        mustChangePassword: false,
      });
      results.push({ row: row.row, name: row.name, email: row.normalizedEmail, outcome: 'success' });
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      results.push({
        row: row.row,
        name: row.name,
        email: row.normalizedEmail,
        outcome: 'failed',
        reason: code ? mapAuthError(code) : 'Something went wrong. Please try again.',
      });
    }
    onProgress(i + 1, rows.length);
  }
  return results;
}
