import { Link } from 'react-router-dom';
import { useAdminCourses } from '@/features/courses/hooks';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/LinkButton';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-3xl font-bold text-foreground">{value}</p>
    </Card>
  );
}

export function DashboardPage() {
  const { data: courses, isLoading, isError } = useAdminCourses();

  const active = (courses ?? []).filter((c) => !c.archivedAt);
  const published = active.filter((c) => c.isPublished).length;
  const drafts = active.filter((c) => !c.isPublished).length;
  const archived = (courses ?? []).length - active.length;
  const recent = [...(courses ?? [])].slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview of your Learnly content.</p>
        </div>
        <LinkButton to="/admin/courses/new">+ Add course</LinkButton>
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        // A genuine Firestore read failure must never look identical to "you
        // have zero courses" — surfaced distinctly instead of silently
        // rendering as "No courses yet.", without exposing raw Firebase
        // internals to the user.
        <Alert tone="error">Couldn't load your courses. Check your connection and try again.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile label="Total courses" value={active.length} />
            <StatTile label="Published" value={published} />
            <StatTile label="Drafts" value={drafts} />
            <StatTile label="Archived" value={archived} />
          </div>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Recent courses</h2>
              <Link to="/admin/courses" className="text-sm font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No courses yet. Create your first one.</p>
            ) : (
              <div className="flex flex-col divide-y divide-border">
                {recent.map((course) => (
                  <Link
                    key={course.courseId}
                    to={`/admin/courses/${course.courseId}`}
                    className="flex items-center justify-between gap-3 py-3 hover:opacity-80"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{course.title}</p>
                      <p className="text-xs text-muted-foreground">{course.category}</p>
                    </div>
                    {course.archivedAt ? (
                      <Badge tone="destructive">Archived</Badge>
                    ) : course.isPublished ? (
                      <Badge tone="success">Published</Badge>
                    ) : (
                      <Badge tone="muted">Draft</Badge>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
