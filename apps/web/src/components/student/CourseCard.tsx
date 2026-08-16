import { Link } from 'react-router-dom';
import { computeProgressPercent, getCourseAccent, type Course, type CourseProgress } from '@workspace/shared';
import { useStudentSessions } from '@/features/student/hooks';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/student/ProgressBar';
import { CourseThumbnail } from '@/components/student/CourseThumbnail';

const ACCENT_BADGE_TONE = { coral: 'accent', sage: 'muted' } as const;

/**
 * One published-course card, used on both /learn (shelf) and /learn/courses
 * (full list). Owns its own session-count query — the same
 * courseKeys.sessions(courseId) cache key apps/mobile and this app's other
 * pages already use, so opening the course detail page right after is a
 * cache hit, not a second network round trip.
 */
export function CourseCard({ course, progress }: { course: Course; progress: CourseProgress | undefined }) {
  const { data: sessions } = useStudentSessions(course.courseId);
  const totalSessions = sessions?.length ?? 0;
  const completedCount = progress?.completed.length ?? 0;
  const percent = computeProgressPercent(completedCount, totalSessions);
  const started = completedCount > 0 || !!progress?.lastSessionId;

  return (
    <Card className="flex flex-col overflow-hidden transition hover:shadow-md">
      <Link to={`/learn/courses/${course.courseId}`} className="flex flex-1 flex-col">
        <div className="aspect-video w-full overflow-hidden bg-muted">
          <CourseThumbnail url={course.thumbnailUrl} title={course.title} className="h-full w-full" />
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <Badge tone={ACCENT_BADGE_TONE[getCourseAccent(course.courseId)]}>{course.category}</Badge>
          <h3 className="text-sm font-semibold text-foreground">{course.title}</h3>
          <p className="line-clamp-2 text-xs text-muted-foreground">{course.description}</p>
          <p className="mt-auto text-xs text-muted-foreground">
            with {course.instructor}{totalSessions ? ` · ${totalSessions} session${totalSessions === 1 ? '' : 's'}` : ''}
          </p>
          <div className="flex items-center gap-2 pt-1">
            <ProgressBar progress={percent} />
            <span className="shrink-0 text-xs font-semibold text-foreground">{percent}%</span>
          </div>
          <span className="mt-2 inline-flex items-center justify-center rounded-md border border-border px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted">
            {started ? (percent >= 100 ? 'Review course' : 'Continue') : 'Start course'}
          </span>
        </div>
      </Link>
    </Card>
  );
}
