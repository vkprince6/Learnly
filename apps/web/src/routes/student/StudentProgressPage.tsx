import { useMemo } from 'react';
import { computeProgressPercent } from '@workspace/shared';
import { useStudentCourses, useStudentProgress, useStudentSessionsBatch } from '@/features/student/hooks';
import { CourseProgressRow } from '@/components/student/CourseProgressRow';
import { ProgressBar } from '@/components/student/ProgressBar';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';
import { LinkButton } from '@/components/ui/LinkButton';

export function StudentProgressPage() {
  const { data: courses, isLoading: isCoursesLoading, isError: isCoursesError } = useStudentCourses();
  const { data: progress, isLoading: isProgressLoading, isError: isProgressError } = useStudentProgress();

  const startedCourses = useMemo(
    () => (courses ?? []).filter((course) => !!progress?.[course.courseId]),
    [courses, progress],
  );
  const sessionResults = useStudentSessionsBatch(startedCourses.map((c) => c.courseId));

  if (isCoursesLoading || isProgressLoading) return <Spinner />;
  if (isCoursesError || isProgressError) return <Alert tone="error">Unable to load your progress. Please try again.</Alert>;

  if (startedCourses.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold text-foreground">My Learning</h1>
        <EmptyState
          title="You haven't started learning yet."
          description="Explore courses to begin."
          action={<LinkButton to="/learn/courses">Explore courses</LinkButton>}
        />
      </div>
    );
  }

  let totalCompleted = 0;
  let totalSessions = 0;
  let coursesCompleted = 0;
  startedCourses.forEach((course, i) => {
    const sessions = sessionResults[i]?.data;
    const completed = progress?.[course.courseId]?.completed.length ?? 0;
    totalCompleted += completed;
    if (sessions) {
      totalSessions += sessions.length;
      if (sessions.length > 0 && completed >= sessions.length) coursesCompleted += 1;
    }
  });
  const overallPercent = computeProgressPercent(totalCompleted, totalSessions);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">My Learning</h1>

      <div className="rounded-xl border border-border bg-card p-5">
        <p className="text-sm font-semibold text-muted-foreground">Overall Progress</p>
        <div className="mt-2 flex items-center gap-3">
          <ProgressBar progress={overallPercent} height={10} />
          <span className="shrink-0 text-lg font-bold text-foreground">{overallPercent}%</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-6 text-sm">
          <span><strong className="text-foreground">{startedCourses.length}</strong> <span className="text-muted-foreground">courses started</span></span>
          <span><strong className="text-foreground">{coursesCompleted}</strong> <span className="text-muted-foreground">courses completed</span></span>
          <span><strong className="text-foreground">{totalCompleted}</strong> <span className="text-muted-foreground">sessions completed</span></span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {startedCourses.map((course) => (
          <CourseProgressRow key={course.courseId} course={course} progress={progress?.[course.courseId]} />
        ))}
      </div>
    </div>
  );
}
