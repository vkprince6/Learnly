import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { computeProgressPercent } from '@workspace/shared';
import { useAuth } from '@/context/AuthContext';
import { useStudentCourse, useStudentCourses, useStudentProgress, useStudentSessions } from '@/features/student/hooks';
import { CourseCard } from '@/components/student/CourseCard';
import { ProgressBar } from '@/components/student/ProgressBar';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';
import { LinkButton } from '@/components/ui/LinkButton';

/** Deterministic "what should Continue Learning point at" — the published
 * course whose progress doc has the most recent updatedAt. A course whose
 * progress doc references it but is no longer in the published list (since
 * unpublished/archived/deleted) is skipped rather than shown as broken. */
function pickContinueCourseId(
  courseIds: string[],
  progress: Record<string, { updatedAt: { toMillis: () => number } | null }> | undefined,
): string | undefined {
  if (!progress) return undefined;
  let best: { courseId: string; at: number } | undefined;
  for (const courseId of courseIds) {
    const entry = progress[courseId];
    const at = entry?.updatedAt?.toMillis() ?? -1;
    if (at >= 0 && (!best || at > best.at)) best = { courseId, at };
  }
  return best?.courseId;
}

function ContinueLearningCard({ courseId }: { courseId: string }) {
  const { data: course, isError: isCourseError } = useStudentCourse(courseId);
  const { data: sessions, isError: isSessionsError } = useStudentSessions(courseId);
  const { data: progress } = useStudentProgress();
  const entry = progress?.[courseId];

  // A genuine query failure must never look identical to "still loading" —
  // this card previously spun forever on a real error, since `!course` is
  // just as true on failure as it is before the response arrives.
  if (isCourseError || isSessionsError) {
    return <Alert tone="error">Unable to load your last course. Please try again.</Alert>;
  }
  if (!course || !sessions) return <Spinner />;

  const lastSession = sessions.find((s) => s.sessionId === entry?.lastSessionId) ?? sessions[0];
  const percent = computeProgressPercent(entry?.completed.length ?? 0, sessions.length);

  if (!lastSession) return null;

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-navy p-6 text-white sm:flex-row sm:items-center sm:justify-between">
      <div className="flex-1">
        <p className="text-xs font-bold tracking-wide text-primary">CONTINUE LEARNING</p>
        <h2 className="mt-2 text-xl font-bold">{course.title}</h2>
        <p className="mt-1 text-sm text-white/60">
          Session {lastSession.sessionNumber} · {lastSession.title}
        </p>
        <div className="mt-4 flex max-w-xs items-center gap-3">
          <ProgressBar progress={percent} height={6} />
          <span className="shrink-0 text-xs font-semibold text-sage">{percent}%</span>
        </div>
      </div>
      <Link
        to={`/learn/courses/${courseId}/sessions/${lastSession.sessionId}`}
        className="inline-flex items-center justify-center gap-2 self-start rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
      >
        Resume session →
      </Link>
    </div>
  );
}

export function StudentHomePage() {
  const { user } = useAuth();
  const { data: courses, isLoading, isError } = useStudentCourses();
  const { data: progress } = useStudentProgress();

  const continueCourseId = useMemo(
    () => pickContinueCourseId((courses ?? []).map((c) => c.courseId), progress),
    [courses, progress],
  );

  const firstName = user?.name?.split(' ')[0] || 'there';

  if (isLoading) return <Spinner />;
  if (isError) return <Alert tone="error">Unable to load your courses. Please try again.</Alert>;

  if (!courses || courses.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold text-foreground">Welcome, {firstName}</h1>
        <EmptyState title="No courses are available yet." description="Check back later for new learning content." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Welcome, {firstName}</h1>
        <p className="text-sm text-muted-foreground">A little progress goes a long way.</p>
      </div>

      {continueCourseId ? (
        <ContinueLearningCard courseId={continueCourseId} />
      ) : (
        <EmptyState
          title="You haven't started learning yet."
          description="Explore courses to begin."
          action={<LinkButton to="/learn/courses">Start learning</LinkButton>}
        />
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">Your courses</h2>
        <Link to="/learn/courses" className="text-sm font-semibold text-primary hover:underline">
          See all
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.slice(0, 6).map((course) => (
          <CourseCard key={course.courseId} course={course} progress={progress?.[course.courseId]} />
        ))}
      </div>
    </div>
  );
}
