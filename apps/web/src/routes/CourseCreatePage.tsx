import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { CourseForm, type CourseFormValues } from '@/features/courses/CourseForm';
import { useCreateCourse } from '@/features/courses/hooks';

export function CourseCreatePage() {
  const navigate = useNavigate();
  const createCourse = useCreateCourse();

  const handleSubmit = async (values: CourseFormValues) => {
    const courseId = await createCourse.mutateAsync({ ...values, isPublished: false });
    navigate(`/admin/courses/${courseId}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Add course</h1>
        <p className="text-sm text-muted-foreground">
          New courses are always saved as a draft first — add sessions, then publish when ready.
        </p>
      </div>
      <Card className="max-w-2xl p-6">
        <CourseForm submitLabel="Save draft" onSubmit={handleSubmit} />
      </Card>
    </div>
  );
}
