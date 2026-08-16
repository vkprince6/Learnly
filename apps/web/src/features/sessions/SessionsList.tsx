import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Session } from '@workspace/shared';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LinkButton } from '@/components/ui/LinkButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useDeleteSession, useReorderSessions, useSetSessionPublished } from '@/features/sessions/hooks';

/** Thumbnail-only YouTube link for the (already narrow) session row — the row
 * itself shows the session's title/duration right next to this, so repeating
 * the title inside the preview too (as YouTubePreview does for the session
 * form page, where it stands alone) would just crowd and overlap both. */
function SessionThumbnail({ videoId, title }: { videoId: string; title: string }) {
  return (
    <a
      href={`https://www.youtube.com/watch?v=${videoId}`}
      target="_blank"
      rel="noreferrer"
      title={`Open "${title}" on YouTube`}
      className="block shrink-0 overflow-hidden rounded-md border border-border transition hover:border-primary"
    >
      <img src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`} alt={`${title} thumbnail`} className="h-14 w-24 object-cover" />
    </a>
  );
}

function SessionRow({
  session,
  courseId,
  onDelete,
}: {
  session: Session;
  courseId: string;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: session.sessionId });
  const setPublished = useSetSessionPublished(courseId);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-md border border-border bg-white p-3 ${isDragging ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${session.title}`}
        className="cursor-grab touch-none rounded p-1.5 text-muted-foreground hover:bg-muted active:cursor-grabbing"
      >
        ⠿
      </button>
      <span className="w-6 shrink-0 text-center text-sm font-semibold text-muted-foreground">{session.sessionNumber}</span>
      <SessionThumbnail videoId={session.youtubeVideoId} title={session.title} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{session.title}</p>
        <p className="text-xs text-muted-foreground">{session.duration}</p>
      </div>
      {session.isPublished ? <Badge tone="success">Published</Badge> : <Badge tone="muted">Draft</Badge>}
      <div className="flex shrink-0 gap-2">
        <Button
          variant="secondary"
          className="px-2.5 py-1.5 text-xs"
          isLoading={setPublished.isPending}
          onClick={() => setPublished.mutate({ sessionId: session.sessionId, isPublished: !session.isPublished })}
        >
          {session.isPublished ? 'Unpublish' : 'Publish'}
        </Button>
        <LinkButton
          to={`/admin/courses/${courseId}/sessions/${session.sessionId}`}
          variant="ghost"
          className="px-2.5 py-1.5 text-xs"
        >
          Edit
        </LinkButton>
        <Button variant="destructive" className="px-2.5 py-1.5 text-xs" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </div>
  );
}

export function SessionsList({ courseId, sessions }: { courseId: string; sessions: Session[] }) {
  const reorder = useReorderSessions(courseId);
  const deleteSession = useDeleteSession(courseId);
  const [pendingDelete, setPendingDelete] = useState<Session | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const ordered = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = ordered.findIndex((s) => s.sessionId === active.id);
    const newIndex = ordered.findIndex((s) => s.sessionId === over.id);
    const next = arrayMove(ordered, oldIndex, newIndex);
    reorder.mutate(next.map((s) => s.sessionId));
  };

  if (ordered.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border bg-white/50 px-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">No sessions yet.</p>
        <LinkButton to={`/admin/courses/${courseId}/sessions/new`} className="mt-3 inline-flex">
          + Add session
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ordered.map((s) => s.sessionId)} strategy={verticalListSortingStrategy}>
          {ordered.map((session) => (
            <SessionRow
              key={session.sessionId}
              session={session}
              courseId={courseId}
              onDelete={() => setPendingDelete(session)}
            />
          ))}
        </SortableContext>
      </DndContext>

      {pendingDelete ? (
        <ConfirmDialog
          title={`Delete "${pendingDelete.title}"?`}
          description="This permanently removes the session. This cannot be undone."
          confirmLabel="Delete"
          destructive
          isLoading={deleteSession.isPending}
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            await deleteSession.mutateAsync(pendingDelete.sessionId);
            setPendingDelete(null);
          }}
        />
      ) : null}
    </div>
  );
}
