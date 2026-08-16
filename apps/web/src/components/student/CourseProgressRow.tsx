import { Link } from 'react-router-dom';
import { computeProgressPercent, type Course, type CourseProgress } from '@workspace/shared';
import { useStudentSessions } from '@/features/student/hooks';
import { ProgressBar } from '@/components/student/ProgressBar';

/** Compact per-course progress row — used on /learn/progress and /learn's
 * "Continue learning" section. Owns its own session-count query, same cache
 * key convention as CourseCard, so it's a cache hit once that page has
 * already been visited. */
export function CourseProgressRow({ course, progress }: { course: Course; progress: CourseProgress | undefined }) {
  const { data: sessions } = useStudentSessions(course.courseId);
  const totalSessions = sessions?.length ?? 0;
  const completedCount = progress?.completed.length ?? 0;
  const percent = computeProgressPercent(completedCount, totalSessions);

  return (
    <Link
      to={`/learn/courses/${course.courseId}`}
      className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 transition hover:border-primary"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{course.title}</h3>
        <span className="shrink-0 text-xs font-semibold text-primary">{percent}%</span>
      </div>
      <ProgressBar progress={percent} height={8} />
      <p className="text-xs text-muted-foreground">{completedCount} / {totalSessions} sessions</p>
    </Link>
  );
}
