import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useArchiveCourse, useAdminCourses, useDeleteCourse, useSetCoursePublished } from '@/features/courses/hooks';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LinkButton } from '@/components/ui/LinkButton';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Alert } from '@/components/ui/Alert';
import type { Course } from '@workspace/shared';

type Filter = 'all' | 'published' | 'draft' | 'archived';

function statusOf(course: Course): Filter {
  if (course.archivedAt) return 'archived';
  return course.isPublished ? 'published' : 'draft';
}

export function CoursesListPage() {
  const { data: courses, isLoading, isError } = useAdminCourses();
  const setPublished = useSetCoursePublished();
  const archive = useArchiveCourse();
  const deleteCourseMutation = useDeleteCourse();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [pendingDelete, setPendingDelete] = useState<Course | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return (courses ?? []).filter((course) => {
      if (filter !== 'all' && statusOf(course) !== filter) return false;
      const haystack = `${course.title} ${course.category} ${course.instructor}`.toLowerCase();
      return haystack.includes(search.toLowerCase());
    });
  }, [courses, search, filter]);

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (error) {
      setActionError((error as { message?: string })?.message ?? 'Something went wrong. Please try again.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Courses</h1>
          <p className="text-sm text-muted-foreground">{courses?.length ?? 0} total</p>
        </div>
        <LinkButton to="/admin/courses/new">+ Add course</LinkButton>
      </div>

      {actionError ? <Alert tone="error">{actionError}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses"
          className="h-10 w-full max-w-xs rounded-md border border-input bg-white px-3.5 text-sm outline-none focus:border-primary"
        />
        <div className="flex gap-1.5">
          {(['all', 'published', 'draft', 'archived'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === f ? 'bg-navy text-white' : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : isError ? (
        // A genuine Firestore read failure must never look identical to "no
        // courses match your search" — surfaced distinctly instead.
        <Alert tone="error">Couldn't load courses. Check your connection and try again.</Alert>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No courses found"
          description="Try a different search or filter, or create a new course."
          action={<LinkButton to="/admin/courses/new">+ Add course</LinkButton>}
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((course) => {
                const status = statusOf(course);
                return (
                  <tr key={course.courseId}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/courses/${course.courseId}`} className="font-medium text-foreground hover:text-primary">
                        {course.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">{course.instructor}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{course.category}</td>
                    <td className="px-4 py-3">
                      {status === 'archived' ? (
                        <Badge tone="destructive">Archived</Badge>
                      ) : status === 'published' ? (
                        <Badge tone="success">Published</Badge>
                      ) : (
                        <Badge tone="muted">Draft</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {course.updatedAt ? course.updatedAt.toDate().toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={`/admin/courses/${course.courseId}`}
                          className="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                        >
                          Open
                        </Link>
                        {status !== 'archived' ? (
                          <Button
                            variant="secondary"
                            className="px-2.5 py-1.5 text-xs"
                            isLoading={setPublished.isPending}
                            onClick={() =>
                              runAction(() =>
                                setPublished.mutateAsync({ courseId: course.courseId, isPublished: !course.isPublished }),
                              )
                            }
                          >
                            {course.isPublished ? 'Unpublish' : 'Publish'}
                          </Button>
                        ) : null}
                        <Button
                          variant="secondary"
                          className="px-2.5 py-1.5 text-xs"
                          isLoading={archive.isPending}
                          onClick={() =>
                            runAction(() =>
                              archive.mutateAsync({ courseId: course.courseId, archived: status !== 'archived' }),
                            )
                          }
                        >
                          {status === 'archived' ? 'Restore' : 'Archive'}
                        </Button>
                        <Button
                          variant="destructive"
                          className="px-2.5 py-1.5 text-xs"
                          onClick={() => setPendingDelete(course)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {pendingDelete ? (
        <ConfirmDialog
          title={`Delete "${pendingDelete.title}"?`}
          description="This permanently deletes the course and all of its sessions. This cannot be undone."
          confirmLabel="Delete permanently"
          destructive
          requireTypedConfirmation={pendingDelete.title}
          isLoading={deleteCourseMutation.isPending}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() =>
            runAction(async () => {
              await deleteCourseMutation.mutateAsync(pendingDelete.courseId);
              setPendingDelete(null);
            })
          }
        />
      ) : null}
    </div>
  );
}
