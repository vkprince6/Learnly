import { Link, useNavigate, useParams } from 'react-router-dom';
import { computeProgressPercent } from '@workspace/shared';
import { useStudentCourse, useStudentProgress, useStudentSessions } from '@/features/student/hooks';
import { ProgressBar } from '@/components/student/ProgressBar';
import { CourseThumbnail } from '@/components/student/CourseThumbnail';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';

export function StudentCourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { data: course, isLoading: isCourseLoading, isError: isCourseError } = useStudentCourse(courseId);
  const { data: sessions, isLoading: isSessionsLoading, isError: isSessionsError } = useStudentSessions(courseId);
  const { data: progress } = useStudentProgress();

  if (isCourseLoading || isSessionsLoading) return <Spinner />;

  // A genuine query failure (or a course since unpublished/deleted) must never
  // look identical to "still loading" — surfaced distinctly instead.
  if (isCourseError || isSessionsError || !course) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <Alert tone="error">Unable to load this course. Please try again.</Alert>
        <button onClick={() => navigate(-1)} className="text-sm font-semibold text-primary hover:underline">
          Go back
        </button>
      </div>
    );
  }

  const completed = progress?.[course.courseId]?.completed ?? [];
  const lastSessionId = progress?.[course.courseId]?.lastSessionId;
  const percent = computeProgressPercent(completed.length, sessions?.length ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <Link to="/learn/courses" className="text-sm font-semibold text-muted-foreground hover:text-primary">
        ← All courses
      </Link>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="aspect-[21/9] w-full overflow-hidden bg-muted">
          <CourseThumbnail url={course.thumbnailUrl} title={course.title} className="h-full w-full" />
        </div>
        <div className="flex flex-col gap-3 p-5">
          <Badge tone="accent">{course.category}</Badge>
          <h1 className="text-2xl font-bold text-foreground">{course.title}</h1>
          <p className="text-sm text-muted-foreground">
            with {course.instructor} · {sessions?.length ?? 0} session{(sessions?.length ?? 0) === 1 ? '' : 's'}
          </p>
          <p className="text-sm text-secondary-foreground">{course.description}</p>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="font-semibold text-foreground">{completed.length} of {sessions?.length ?? 0} complete</span>
            <span className="font-bold text-primary">{percent}%</span>
          </div>
          <ProgressBar progress={percent} height={8} />
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-foreground">Sessions</h2>
          <span className="text-sm text-muted-foreground">{sessions?.length ?? 0} lessons</span>
        </div>

        {!sessions || sessions.length === 0 ? (
          <EmptyState title="No sessions are available for this course yet." description="Check back soon." />
        ) : (
          <div className="flex flex-col gap-2">
            {sessions.map((session) => {
              const isComplete = completed.includes(session.sessionId);
              const isContinue = !isComplete && session.sessionId === lastSessionId;
              return (
                <Link
                  key={session.sessionId}
                  to={`/learn/courses/${course.courseId}/sessions/${session.sessionId}`}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 transition hover:border-primary"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isComplete ? 'bg-success text-white' : 'bg-secondary text-secondary-foreground'
                    }`}
                    aria-hidden
                  >
                    {isComplete ? '✓' : String(session.sessionNumber).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{session.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {session.duration}
                      {session.notesUrl ? ' · Notes available' : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-primary">
                    {isComplete ? 'Completed' : isContinue ? 'Continue' : 'Not started'}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
