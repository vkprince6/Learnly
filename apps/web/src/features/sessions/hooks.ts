import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminListSessions,
  createSession,
  deleteSession,
  reorderSessions,
  setSessionPublished,
  updateSession,
  type NewSessionInput,
  type Session,
} from '@workspace/shared';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';
import { adminCourseKeys } from '@/lib/queryKeys';

export function useAdminSessions(courseId: string | undefined) {
  return useQuery({
    queryKey: adminCourseKeys.sessions(courseId ?? ''),
    queryFn: () => adminListSessions(db, courseId as string),
    enabled: !!courseId,
  });
}

export function useCreateSession(courseId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (input: NewSessionInput) => {
      if (!user) throw new Error('You must be signed in to create a session.');
      return createSession(db, user.uid, courseId, input);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.sessions(courseId) }),
  });
}

export function useUpdateSession(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sessionId,
      patch,
    }: {
      sessionId: string;
      patch: Partial<Omit<Session, 'sessionId' | 'courseId' | 'createdAt' | 'createdBy' | 'youtubeVideoId'>>;
    }) => updateSession(db, courseId, sessionId, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.sessions(courseId) }),
  });
}

export function useSetSessionPublished(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, isPublished }: { sessionId: string; isPublished: boolean }) =>
      setSessionPublished(db, courseId, sessionId, isPublished),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.sessions(courseId) }),
  });
}

export function useDeleteSession(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => deleteSession(db, courseId, sessionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.sessions(courseId) }),
  });
}

export function useReorderSessions(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedSessionIds: string[]) => reorderSessions(db, courseId, orderedSessionIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminCourseKeys.sessions(courseId) }),
  });
}
