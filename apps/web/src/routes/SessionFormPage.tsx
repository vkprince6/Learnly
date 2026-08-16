import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { extractYouTubeVideoId, isSafeResourceUrl, isValidYouTubeUrl } from '@workspace/shared';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Switch';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { YouTubePreview } from '@/components/YouTubePreview';
import { useAdminSessions, useCreateSession, useUpdateSession } from '@/features/sessions/hooks';
import { useYouTubeEmbedCheck } from '@/hooks/useYouTubeEmbedCheck';

export function SessionFormPage() {
  const { courseId = '', sessionId } = useParams();
  const navigate = useNavigate();
  const isEditing = !!sessionId;

  const { data: sessions, isLoading } = useAdminSessions(courseId);
  const createSession = useCreateSession(courseId);
  const updateSession = useUpdateSession(courseId);

  const existing = sessions?.find((s) => s.sessionId === sessionId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [notesUrl, setNotesUrl] = useState('');
  const [objectives, setObjectives] = useState<string[]>(['']);
  const [sessionNumber, setSessionNumber] = useState(1);
  const [isPublished, setIsPublished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!hydrated && (existing || (!isEditing && sessions))) {
      if (existing) {
        setTitle(existing.title);
        setDescription(existing.description);
        setYoutubeUrl(existing.youtubeUrl);
        setDuration(existing.duration);
        setNotes(existing.notes ?? '');
        setNotesUrl(existing.notesUrl ?? '');
        setObjectives(existing.objectives.length ? existing.objectives : ['']);
        setSessionNumber(existing.sessionNumber);
        setIsPublished(existing.isPublished);
      } else if (!isEditing) {
        setSessionNumber((sessions?.length ?? 0) + 1);
      }
      setHydrated(true);
    }
  }, [existing, sessions, isEditing, hydrated]);

  const videoId = useMemo(() => (youtubeUrl ? extractYouTubeVideoId(youtubeUrl) : null), [youtubeUrl]);
  const youtubeValid = !youtubeUrl || isValidYouTubeUrl(youtubeUrl);
  const notesUrlValid = isSafeResourceUrl(notesUrl);
  // Live, before-you-publish check: does this video actually load in a real
  // embedded player right now? Catches "embedding disabled by owner" here,
  // in the admin form, instead of a student discovering it later. Free —
  // the public YouTube IFrame Player API, no Data API, no key.
  const embedCheck = useYouTubeEmbedCheck(videoId);

  if (isLoading || !hydrated) return <Spinner />;
  if (isEditing && !existing) return <Alert tone="error">Session not found.</Alert>;

  const updateObjective = (index: number, value: string) =>
    setObjectives((prev) => prev.map((o, i) => (i === index ? value : o)));
  const addObjective = () => setObjectives((prev) => [...prev, '']);
  const removeObjective = (index: number) => setObjectives((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !description.trim() || !youtubeUrl.trim()) {
      setError('Title, description, and a YouTube URL are required.');
      return;
    }
    if (!isValidYouTubeUrl(youtubeUrl)) {
      setError('Enter a valid YouTube video URL.');
      return;
    }
    if (!notesUrlValid) {
      setError('Session notes/resources must be a valid https link (e.g. a Google Drive share link).');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    const cleanObjectives = objectives.map((o) => o.trim()).filter(Boolean);
    const trimmedNotesUrl = notesUrl.trim();
    try {
      if (isEditing && sessionId) {
        await updateSession.mutateAsync({
          sessionId,
          patch: { title, description, youtubeUrl, duration, objectives: cleanObjectives, notes, notesUrl: trimmedNotesUrl, isPublished, sessionNumber },
        });
      } else {
        await createSession.mutateAsync({
          sessionNumber,
          title,
          description,
          youtubeUrl,
          duration,
          objectives: cleanObjectives,
          notes,
          notesUrl: trimmedNotesUrl,
          isPublished,
        });
      }
      navigate(`/admin/courses/${courseId}`);
    } catch (err) {
      setError((err as { message?: string })?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-foreground">{isEditing ? 'Edit session' : 'Add session'}</h1>
      <Card className="max-w-2xl p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isSubmitting} />
          <TextAreaField
            label="Description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isSubmitting}
          />

          <TextField
            label="YouTube URL"
            placeholder="https://www.youtube.com/watch?v=..."
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            disabled={isSubmitting}
            error={youtubeUrl && !youtubeValid ? 'Not a recognized YouTube video link.' : undefined}
          />
          {videoId ? (
            <div className="flex flex-col gap-1.5">
              <YouTubePreview videoId={videoId} title={title} />
              {embedCheck.status === 'checking' ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" aria-hidden />
                  Checking whether this video can be played inside Learnly…
                </p>
              ) : embedCheck.status === 'ok' ? (
                <p className="text-xs font-medium text-success">✓ This video plays correctly inside Learnly.</p>
              ) : embedCheck.status === 'error' ? (
                <p className="text-xs font-medium text-destructive">
                  ⚠ {embedCheck.message} Students won't be able to play this video either — consider
                  replacing it with a different YouTube video.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Duration"
              placeholder="e.g. 12 min"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              disabled={isSubmitting}
            />
            <TextField
              label="Session number"
              type="number"
              min={1}
              value={sessionNumber}
              onChange={(e) => setSessionNumber(Number(e.target.value) || 1)}
              disabled={isSubmitting}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-foreground">Learning objectives</span>
            {objectives.map((objective, index) => (
              <div key={index} className="flex gap-2">
                <input
                  value={objective}
                  onChange={(e) => updateObjective(index, e.target.value)}
                  placeholder={`Objective ${index + 1}`}
                  disabled={isSubmitting}
                  className="h-10 flex-1 rounded-md border border-input bg-white px-3 text-sm outline-none focus:border-primary"
                />
                {objectives.length > 1 ? (
                  <Button type="button" variant="ghost" className="px-2.5" onClick={() => removeObjective(index)}>
                    ✕
                  </Button>
                ) : null}
              </div>
            ))}
            <Button type="button" variant="secondary" className="self-start px-3 py-1.5 text-xs" onClick={addObjective}>
              + Add objective
            </Button>
          </div>

          <TextAreaField
            label="Notes (optional)"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={isSubmitting}
          />

          <div className="flex flex-col gap-1.5">
            <TextField
              label="Session Notes / Resources (optional)"
              placeholder="https://drive.google.com/..."
              value={notesUrl}
              onChange={(e) => setNotesUrl(e.target.value)}
              disabled={isSubmitting}
              error={notesUrl && !notesUrlValid ? 'Enter a valid https link.' : undefined}
            />
            <p className="text-xs text-muted-foreground">
              A Google Drive doc, PDF, or folder link for this session. Only students who can
              read this session receive the link — but Drive's own sharing permissions (not
              Firestore) still control who can actually open it, so make sure the file is shared
              as "Anyone with the link can view."
            </p>
            {notesUrl && notesUrlValid ? (
              <a
                href={notesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open resource to confirm it's accessible ↗
              </a>
            ) : null}
          </div>

          <Switch checked={isPublished} onChange={setIsPublished} label="Published (visible to students)" />

          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button type="submit" isLoading={isSubmitting} className="self-start">
            {isEditing ? 'Save changes' : 'Add session'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
