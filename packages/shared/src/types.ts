import type { Timestamp } from 'firebase/firestore';

export interface Course {
  courseId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  category: string;
  instructor: string;
  isPublished: boolean;
  /**
   * Soft-delete/archive marker, added for the admin dashboard's "archive course"
   * action (Milestone 6+). Optional because existing courses created before this
   * field existed simply don't have it yet — treat "missing" the same as `null`
   * (not archived), never assume it is always present.
   */
  archivedAt?: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string;
}

export interface Session {
  sessionId: string;
  courseId: string;
  sessionNumber: number;
  title: string;
  description: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  duration: string;
  objectives: string[];
  /**
   * Not part of the original required schema — the session-player screen shows a
   * "Keep this in mind" card from this field. Kept optional so the screen degrades
   * gracefully (card just doesn't render) if a session omits it.
   */
  notes?: string;
  /**
   * Optional external resource link (Google Drive doc/PDF/folder, etc.) —
   * distinct from `notes` above, which is short free-text, not a link.
   * Empty string means "no resource," matching `notes`'s own convention
   * rather than using `null` (kept consistent with the existing field
   * beside it). Validated client-side via resourceUrl.ts's
   * isSafeResourceUrl() and re-validated server-side in firestore.rules —
   * see that file's own limitation note about Google Drive's sharing
   * permissions being outside Firestore's control.
   */
  notesUrl?: string;
  isPublished: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string;
}
