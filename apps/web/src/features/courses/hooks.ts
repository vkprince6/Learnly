import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminGetCourse,
  adminListCourses,
  archiveCourse,
  createCourse,
  deleteCourse,
  setCoursePublished,
  updateCourse,
  type Course,
  type NewCourseInput,
} from '@workspace/shared';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';
import { adminCourseKeys } from '@/lib/queryKeys';

// Milestone 6.1 — Spark/₹0 migration: every mutation below now writes directly
// to Firestore via @workspace/shared's courseAdmin.ts, instead of calling a
// Cloud Function (which requires the Blaze plan to deploy). Authorization is
// enforced by firestore.rules (the `admin` custom claim), not by this file —
// see firestore.rules for the authoritative enforcement.

export function useAdminCourses() {
  return useQuery({
    queryKey: adminCourseKeys.all,
    queryFn: () => adminListCourses(db),
  });
}

export function useAdminCourse(courseId: string | undefined) {
  return useQuery({
    queryKey: adminCourseKeys.detail(courseId ?? ''),
    queryFn: () => adminGetCourse(db, courseId as string),
    enabled: !!courseId,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (input: NewCourseInput) => {
      if (!user) throw new Error('You must be signed in to create a course.');
      return createCourse(db, user.uid, input);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.all }),
  });
}

export function useUpdateCourse(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Omit<Course, 'courseId' | 'createdAt' | 'createdBy' | 'archivedAt'>>) =>
      updateCourse(db, courseId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminCourseKeys.all });
      queryClient.invalidateQueries({ queryKey: adminCourseKeys.detail(courseId) });
    },
  });
}

export function useSetCoursePublished() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, isPublished }: { courseId: string; isPublished: boolean }) =>
      setCoursePublished(db, courseId, isPublished),
    onSuccess: (_data, { courseId }) => {
      queryClient.invalidateQueries({ queryKey: adminCourseKeys.all });
      queryClient.invalidateQueries({ queryKey: adminCourseKeys.detail(courseId) });
    },
  });
}

export function useArchiveCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, archived }: { courseId: string; archived: boolean }) =>
      archiveCourse(db, courseId, archived),
    onSuccess: (_data, { courseId }) => {
      queryClient.invalidateQueries({ queryKey: adminCourseKeys.all });
      queryClient.invalidateQueries({ queryKey: adminCourseKeys.detail(courseId) });
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => deleteCourse(db, courseId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.all }),
  });
}
