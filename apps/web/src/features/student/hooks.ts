import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCourse,
  getPublishedCourses,
  getPublishedSessions,
  getSession,
  getAllProgress,
  markSessionComplete,
  setLastSession,
  courseKeys,
  progressKeys,
} from '@workspace/shared';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';

// Milestone 7 — Student Web reads. All read functions are the exact same
// @workspace/shared functions apps/mobile already uses (getPublishedCourses,
// getCourse, getPublishedSessions, getSession) — no duplicate query logic.
// Security is enforced by firestore.rules (published-only reads for
// non-admins, self-scoped progress reads/writes), not by anything here.

export function useStudentCourses() {
  return useQuery({ queryKey: courseKeys.all, queryFn: () => getPublishedCourses(db) });
}

export function useStudentCourse(courseId: string | undefined) {
  return useQuery({
    queryKey: courseKeys.detail(courseId ?? ''),
    queryFn: () => getCourse(db, courseId as string),
    enabled: !!courseId,
  });
}

export function useStudentSessions(courseId: string | undefined) {
  return useQuery({
    queryKey: courseKeys.sessions(courseId ?? ''),
    queryFn: () => getPublishedSessions(db, courseId as string),
    enabled: !!courseId,
  });
}

/** Session counts for several courses at once (e.g. every course a student
 * has touched, for the Progress dashboard's overall percentage) — uses
 * `useQueries` rather than calling `useStudentSessions` in a loop, since the
 * number of courses is dynamic and the Rules of Hooks forbid a variable
 * number of hook calls. Each entry still uses the exact same
 * courseKeys.sessions(courseId) cache key, so it's a cache hit anywhere else
 * that course's sessions were already fetched. */
export function useStudentSessionsBatch(courseIds: string[]) {
  return useQueries({
    queries: courseIds.map((courseId) => ({
      queryKey: courseKeys.sessions(courseId),
      queryFn: () => getPublishedSessions(db, courseId),
    })),
  });
}

export function useStudentSession(courseId: string | undefined, sessionId: string | undefined) {
  return useQuery({
    queryKey: [...courseKeys.sessions(courseId ?? ''), sessionId ?? ''],
    queryFn: () => getSession(db, courseId as string, sessionId as string),
    enabled: !!courseId && !!sessionId,
  });
}

/** One read for a student's entire progress map (every course they've ever
 * touched) — Home, Courses, Course Detail, and Progress all share this one
 * query/cache entry instead of each issuing their own Firestore read. */
export function useStudentProgress() {
  const { user } = useAuth();
  const uid = user?.uid;
  return useQuery({
    queryKey: progressKeys.all(uid ?? ''),
    queryFn: () => getAllProgress(db, uid as string),
    enabled: !!uid,
  });
}

export function useMarkSessionComplete() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: ({ courseId, sessionId }: { courseId: string; sessionId: string }) => {
      if (!user) throw new Error('You must be signed in to track progress.');
      return markSessionComplete(db, user.uid, courseId, sessionId);
    },
    onSuccess: () => {
      if (user) queryClient.invalidateQueries({ queryKey: progressKeys.all(user.uid) });
    },
  });
}

export function useSetLastSession() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: ({ courseId, sessionId }: { courseId: string; sessionId: string }) => {
      if (!user) throw new Error('You must be signed in to track progress.');
      return setLastSession(db, user.uid, courseId, sessionId);
    },
    onSuccess: () => {
      if (user) queryClient.invalidateQueries({ queryKey: progressKeys.all(user.uid) });
    },
  });
}
