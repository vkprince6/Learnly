/**
 * Centralized React Query key conventions, shared so mobile and web never drift
 * apart on cache-key shape (they already dedupe fetches by these exact keys).
 * Existing mobile screens use equivalent inline literals today; new code
 * (starting with the web app) should use these helpers instead.
 */
export const courseKeys = {
  all: ['courses'] as const,
  detail: (courseId: string) => ['course', courseId] as const,
  sessions: (courseId: string) => ['sessions', courseId] as const,
};

/** Milestone 7 — student web's per-user cloud progress cache keys. */
export const progressKeys = {
  all: (uid: string) => ['progress', uid] as const,
  course: (uid: string, courseId: string) => ['progress', uid, courseId] as const,
};

/** Milestone 9 — admin student-management cache keys. Deliberately separate
 * from the student-facing `progressKeys`/`courseKeys` above — an admin's
 * "every student" list must never collide with any per-student cache entry. */
export const studentKeys = {
  all: ['admin', 'students'] as const,
  detail: (uid: string) => ['admin', 'student', uid] as const,
};
