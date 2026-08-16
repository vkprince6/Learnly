import { FormEvent, useState } from 'react';
import { normalizeCourseImageUrl } from '@workspace/shared';
import { Button } from '@/components/ui/Button';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';

export interface CourseFormValues {
  title: string;
  description: string;
  thumbnailUrl: string;
  category: string;
  instructor: string;
}

interface CourseFormProps {
  initialValues?: CourseFormValues;
  submitLabel: string;
  onSubmit: (values: CourseFormValues) => Promise<void>;
}

const EMPTY: CourseFormValues = { title: '', description: '', thumbnailUrl: '', category: '', instructor: '' };

export function CourseForm({ initialValues = EMPTY, submitLabel, onSubmit }: CourseFormProps) {
  const [values, setValues] = useState<CourseFormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [imageUrlError, setImageUrlError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const set = <K extends keyof CourseFormValues>(key: K, value: CourseFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const trimmedImageUrl = values.thumbnailUrl.trim();
  // Preview from the CURRENT typed value, not just the last-saved one, so an
  // admin can confirm a pasted Drive link before ever saving the form.
  const normalizedPreview = trimmedImageUrl ? normalizeCourseImageUrl(trimmedImageUrl) : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.title.trim() || !values.description.trim() || !values.category.trim() || !values.instructor.trim()) {
      setError('Title, description, category, and instructor are required.');
      return;
    }
    // Image is optional, but if something was typed it must be a safe,
    // resolvable https URL — never silently drop what the admin entered.
    const normalizedImage = trimmedImageUrl ? normalizeCourseImageUrl(trimmedImageUrl) : null;
    if (trimmedImageUrl && !normalizedImage) {
      setImageUrlError('Enter a valid https image URL, or a Google Drive share link.');
      return;
    }
    setImageUrlError(null);
    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit({ ...values, thumbnailUrl: normalizedImage ?? '' });
    } catch (err) {
      setError((err as { message?: string })?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <TextField label="Title" value={values.title} onChange={(e) => set('title', e.target.value)} disabled={isSubmitting} />
      <TextAreaField
        label="Description"
        rows={4}
        value={values.description}
        onChange={(e) => set('description', e.target.value)}
        disabled={isSubmitting}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Category" value={values.category} onChange={(e) => set('category', e.target.value)} disabled={isSubmitting} />
        <TextField label="Instructor" value={values.instructor} onChange={(e) => set('instructor', e.target.value)} disabled={isSubmitting} />
      </div>

      <div className="flex flex-col gap-1.5">
        <TextField
          label="Course Image URL"
          placeholder="https://drive.google.com/file/d/.../view"
          value={values.thumbnailUrl}
          onChange={(e) => { set('thumbnailUrl', e.target.value); setPreviewFailed(false); setImageUrlError(null); }}
          disabled={isSubmitting}
          error={imageUrlError ?? undefined}
        />
        <p className="text-xs text-muted-foreground">
          Optional. Paste a Google Drive share link (the file must be shared as "Anyone with the
          link can view" — Firestore access has no bearing on Drive's own permissions) or any
          direct https image URL.
        </p>
        {trimmedImageUrl && normalizedPreview && !previewFailed ? (
          <div className="mt-1 flex items-center gap-3">
            <img
              src={normalizedPreview}
              alt=""
              onError={() => setPreviewFailed(true)}
              onLoad={() => setPreviewFailed(false)}
              className="h-16 w-28 rounded-md border border-border object-cover"
            />
            <button
              type="button"
              onClick={() => { set('thumbnailUrl', ''); setPreviewFailed(false); setImageUrlError(null); }}
              className="text-xs font-semibold text-muted-foreground hover:text-destructive"
            >
              Clear image
            </button>
          </div>
        ) : trimmedImageUrl && normalizedPreview && previewFailed ? (
          // A load failure here doesn't block saving — the file may simply not
          // be shared publicly yet, or this preview may be a false negative
          // (e.g. a CORS quirk); the course still saves with a placeholder
          // shown to students until the image loads (see CourseCard.tsx).
          <p className="text-xs font-medium text-destructive">
            Couldn't load a preview — check the link is shared as "Anyone with the link can view."
            It will still be saved.
          </p>
        ) : null}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" isLoading={isSubmitting} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
