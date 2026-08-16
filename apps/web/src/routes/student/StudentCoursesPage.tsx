import { useMemo, useState } from 'react';
import { useStudentCourses, useStudentProgress } from '@/features/student/hooks';
import { CourseCard } from '@/components/student/CourseCard';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';

export function StudentCoursesPage() {
  const { data: courses, isLoading, isError } = useStudentCourses();
  const { data: progress } = useStudentProgress();
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      (courses ?? []).filter((course) =>
        `${course.title} ${course.category} ${course.instructor}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [courses, search],
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Courses</h1>
        <p className="text-sm text-muted-foreground">{courses?.length ?? 0} published</p>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search courses"
        aria-label="Search courses"
        className="h-10 w-full max-w-xs rounded-md border border-input bg-white px-3.5 text-sm outline-none focus:border-primary"
      />

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        // A genuine Firestore read failure must never look identical to "no
        // courses match your search" — surfaced distinctly instead.
        <Alert tone="error">Unable to load courses. Please try again.</Alert>
      ) : filtered.length === 0 ? (
        courses?.length ? (
          <EmptyState title="No courses found" description="Try a different search keyword." />
        ) : (
          <EmptyState title="No courses are available yet." description="Check back later for new learning content." />
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => (
            <CourseCard key={course.courseId} course={course} progress={progress?.[course.courseId]} />
          ))}
        </div>
      )}
    </div>
  );
}
