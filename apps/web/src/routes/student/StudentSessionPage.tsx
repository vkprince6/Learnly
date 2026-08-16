import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { isSafeResourceUrl } from '@workspace/shared';
import { useStudentCourse, useStudentProgress, useStudentSessions, useMarkSessionComplete, useSetLastSession } from '@/features/student/hooks';
import { YouTubeEmbed } from '@/components/student/YouTubeEmbed';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

export function StudentSessionPage() {
  const { courseId, sessionId } = useParams<{ courseId: string; sessionId: string }>();
  const navigate = useNavigate();
  const { data: course, isLoading: isCourseLoading, isError: isCourseError } = useStudentCourse(courseId);
  const { data: sessions, isLoading: isSessionsLoading, isError: isSessionsError } = useStudentSessions(courseId);
  const { data: progress } = useStudentProgress();
  const markComplete = useMarkSessionComplete();
  const setLastSession = useSetLastSession();

  const sessionIndex = (sessions ?? []).findIndex((s) => s.sessionId === sessionId);
  const session = sessions?.[sessionIndex];
  const previousSession = sessionIndex > 0 ? sessions?.[sessionIndex - 1] : undefined;
  const nextSession = sessions && sessionIndex >= 0 ? sessions[sessionIndex + 1] : undefined;
  const isComplete = session ? (progress?.[courseId ?? '']?.completed.includes(session.sessionId) ?? false) : false;

  // Mirrors apps/mobile's session screen: record "this is the session the
  // student is currently on" as soon as it opens, for Continue Learning.
  useEffect(() => {
    if (courseId && session) {
      setLastSession.mutate({ courseId, sessionId: session.sessionId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, session?.sessionId]);

  if (isCourseLoading || isSessionsLoading) return <Spinner />;

  if (isCourseError || isSessionsError || !course || !session) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <Alert tone="error">Unable to load this session. Please try again.</Alert>
        <button onClick={() => navigate(-1)} className="text-sm font-semibold text-primary hover:underline">
          Go back
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex items-center justify-between">
        <Link to={`/learn/courses/${course.courseId}`} className="text-sm font-semibold text-muted-foreground hover:text-primary">
          ← {course.title}
        </Link>
        <span className="text-xs font-semibold text-muted-foreground">
          Session {sessionIndex + 1} of {sessions?.length ?? 0}
        </span>
      </div>

      <YouTubeEmbed videoId={session.youtubeVideoId || null} title={session.title} />

      {/* Re-validated here, not just trusted from Firestore — a stray legacy
          document written before this field existed, or before rules
          enforced the https-only shape, should never be able to put an
          unsafe scheme into an href. See resourceUrl.ts's own limitation
          note: this only confirms the URL's shape, not that the underlying
          Google Drive file is actually shared with this student. */}
      {session.notesUrl && isSafeResourceUrl(session.notesUrl) ? (
        <a
          href={session.notesUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 self-start rounded-md border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary hover:text-primary"
        >
          <span aria-hidden>📄</span>
          Session Notes &amp; Resources ↗
        </a>
      ) : null}

      <div>
        <p className="text-xs font-bold tracking-wide text-primary">SESSION {String(session.sessionNumber).padStart(2, '0')}</p>
        <h1 className="mt-1 text-2xl font-bold text-foreground">{session.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{session.duration} · Video lesson</p>
        <p className="mt-3 text-sm text-secondary-foreground">{session.description}</p>
      </div>

      {session.objectives.length > 0 ? (
        <div>
          <h2 className="text-base font-bold text-foreground">What you'll learn</h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {session.objectives.map((objective) => (
              <li key={objective} className="flex items-start gap-2 text-sm text-secondary-foreground">
                <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                {objective}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {session.notes ? (
        <div className="flex gap-3 rounded-lg bg-coral-soft p-4">
          <span aria-hidden>🔖</span>
          <div>
            <p className="text-sm font-bold text-foreground">Keep this in mind</p>
            <p className="mt-1 text-sm text-secondary-foreground">{session.notes}</p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
        {previousSession ? (
          <Link
            to={`/learn/courses/${course.courseId}/sessions/${previousSession.sessionId}`}
            className="text-sm font-semibold text-foreground hover:text-primary"
          >
            ← Previous
          </Link>
        ) : (
          <span />
        )}
        <div className="flex flex-col items-center gap-2">
          <Button
            variant={isComplete ? 'secondary' : 'primary'}
            disabled={isComplete || markComplete.isPending}
            isLoading={markComplete.isPending}
            onClick={() => courseId && markComplete.mutate({ courseId, sessionId: session.sessionId })}
          >
            {isComplete ? '✓ Session completed' : 'Mark as complete'}
          </Button>
          {/* Previously a failed write just silently reset the button with no
              explanation — surfaced now instead of leaving the student
              guessing why nothing happened. */}
          {markComplete.isError ? (
            <span className="text-xs font-medium text-destructive">Couldn't save. Please try again.</span>
          ) : null}
        </div>
        {nextSession ? (
          <Link
            to={`/learn/courses/${course.courseId}/sessions/${nextSession.sessionId}`}
            className="text-sm font-semibold text-foreground hover:text-primary"
          >
            Next →
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
