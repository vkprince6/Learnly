/**
 * Admin-scoped React Query key conventions — deliberately separate from
 * @workspace/shared's `courseKeys` (reserved for the student-facing,
 * published-only reads that will power the M7 student web section of this
 * same app). Mixing the two under one key would let an admin's "all courses
 * including drafts" cache accidentally serve a student's "published only"
 * view, or vice versa.
 */
export const adminCourseKeys = {
  all: ['admin', 'courses'] as const,
  detail: (courseId: string) => ['admin', 'course', courseId] as const,
  sessions: (courseId: string) => ['admin', 'sessions', courseId] as const,
};
