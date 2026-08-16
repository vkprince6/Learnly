import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LinkButton } from '@/components/ui/LinkButton';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CourseForm, type CourseFormValues } from '@/features/courses/CourseForm';
import { useAdminCourse, useArchiveCourse, useDeleteCourse, useSetCoursePublished, useUpdateCourse } from '@/features/courses/hooks';
import { useAdminSessions } from '@/features/sessions/hooks';
import { SessionsList } from '@/features/sessions/SessionsList';

export function CourseEditPage() {
  const { courseId = '' } = useParams();
  const navigate = useNavigate();
  const { data: course, isLoading } = useAdminCourse(courseId);
  const { data: sessions, isLoading: sessionsLoading, isError: sessionsError } = useAdminSessions(courseId);
  const updateCourse = useUpdateCourse(courseId);
  const setPublished = useSetCoursePublished();
  const archive = useArchiveCourse();
  const deleteCourseMutation = useDeleteCourse();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) return <Spinner />;
  if (!course) return <Alert tone="error">Course not found.</Alert>;

  const isArchived = !!course.archivedAt;
  const publishedSessionCount = (sessions ?? []).filter((s) => s.isPublished).length;

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (error) {
      setActionError((error as { message?: string })?.message ?? 'Something went wrong. Please try again.');
    }
  };

  const handleSave = async (values: CourseFormValues) => {
    await updateCourse.mutateAsync(values);
  };

  const handleTogglePublish = () => {
    if (!course.isPublished && publishedSessionCount === 0) {
      const proceed = window.confirm(
        'This course has no published sessions yet — students will see an empty course. Publish anyway?',
      );
      if (!proceed) return;
    }
    return runAction(() => setPublished.mutateAsync({ courseId, isPublished: !course.isPublished }));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-foreground">{course.title}</h1>
            {isArchived ? (
              <Badge tone="destructive">Archived</Badge>
            ) : course.isPublished ? (
              <Badge tone="success">Published</Badge>
            ) : (
              <Badge tone="muted">Draft</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{course.category} · {course.instructor}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isArchived ? (
            <Button variant="secondary" isLoading={setPublished.isPending} onClick={handleTogglePublish}>
              {course.isPublished ? 'Unpublish course' : 'Publish course'}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            isLoading={archive.isPending}
            onClick={() => runAction(() => archive.mutateAsync({ courseId, archived: !isArchived }))}
          >
            {isArchived ? 'Restore' : 'Archive'}
          </Button>
          <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </div>

      {actionError ? <Alert tone="error">{actionError}</Alert> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold text-foreground">Course details</h2>
          <CourseForm
            initialValues={{
              title: course.title,
              description: course.description,
              thumbnailUrl: course.thumbnailUrl,
              category: course.category,
              instructor: course.instructor,
            }}
            submitLabel="Save changes"
            onSubmit={handleSave}
          />
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground">
              Sessions <span className="text-sm font-normal text-muted-foreground">({sessions?.length ?? 0})</span>
            </h2>
            <LinkButton to={`/admin/courses/${courseId}/sessions/new`} className="px-3 py-2 text-xs">
              + Add session
            </LinkButton>
          </div>
          {sessionsLoading ? (
            <Spinner />
          ) : sessionsError ? (
            // A genuine Firestore read failure must never look identical to
            // "this course simply has no sessions yet" — surfaced distinctly.
            <Alert tone="error">Couldn't load sessions. Check your connection and try again.</Alert>
          ) : (
            <SessionsList courseId={courseId} sessions={sessions ?? []} />
          )}
        </Card>
      </div>

      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete "${course.title}"?`}
          description="This permanently deletes the course and all of its sessions. This cannot be undone."
          confirmLabel="Delete permanently"
          destructive
          requireTypedConfirmation={course.title}
          isLoading={deleteCourseMutation.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() =>
            runAction(async () => {
              await deleteCourseMutation.mutateAsync(courseId);
              navigate('/admin/courses');
            })
          }
        />
      ) : null}
    </div>
  );
}
