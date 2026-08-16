import { useState } from 'react';
import { normalizeCourseImageUrl } from '@workspace/shared';

/**
 * Course image with a graceful fallback — shared by CourseCard and the
 * Course Detail hero so both handle a missing/invalid/inaccessible image
 * identically, never a broken-image icon or layout collapse.
 *
 * IMPORTANT LIMITATION: normalizeCourseImageUrl() only reshapes a Google
 * Drive share link into a renderable form — it cannot make a
 * permission-restricted Drive file viewable. If the browser fails to load
 * the resulting URL (private file, deleted file, network error), `onError`
 * below swaps to the placeholder — this is the actual enforcement of "no
 * broken-image icon," not anything Firestore or this app can control about
 * Drive's own sharing permissions.
 */
export function CourseThumbnail({ url, title, className = '' }: { url: string | null | undefined; title: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const normalized = normalizeCourseImageUrl(url);

  if (!normalized || failed) {
    return (
      <div className={`flex items-center justify-center bg-muted text-muted-foreground ${className}`}>
        <span aria-hidden className="text-2xl">▤</span>
      </div>
    );
  }

  return (
    <img
      src={normalized}
      // Meaningful alt text (the course title), not empty/decorative — the
      // title is *also* shown as visible text nearby on every page this
      // renders on, but screen-reader users landing on the image directly
      // (e.g. via image-only navigation) still get real context from it.
      alt={`${title} course`}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
