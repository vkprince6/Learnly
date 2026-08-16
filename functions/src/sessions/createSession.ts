import { extractYouTubeVideoId, isValidYouTubeUrl } from '@workspace/shared/lib/youtube';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

interface CreateSessionRequest {
  courseId: string;
  sessionNumber: number;
  title: string;
  description: string;
  youtubeUrl: string;
  duration: string;
  objectives: string[];
  notes?: string;
  isPublished: boolean;
}

// Server-side re-validation of the YouTube URL, even though the admin web form
// already validates it client-side — cheap (reuses the same pure function) and
// guarantees a garbage youtubeVideoId can never reach Firestore even from a
// buggy/compromised admin client, which would otherwise silently break the
// student session player.
export const createSession = onCall({ region: 'asia-south1' }, async (request) => {
  const uid = assertIsAdmin(request);
  const data = request.data as Partial<CreateSessionRequest>;

  if (!data?.courseId || !data?.title?.trim() || !data?.description?.trim() || !data?.youtubeUrl) {
    throw new HttpsError('invalid-argument', 'courseId, title, description, and youtubeUrl are required.');
  }
  if (!isValidYouTubeUrl(data.youtubeUrl)) {
    throw new HttpsError('invalid-argument', 'youtubeUrl is not a recognized YouTube video link.');
  }
  if (!Number.isInteger(data.sessionNumber) || (data.sessionNumber as number) < 1) {
    throw new HttpsError('invalid-argument', 'sessionNumber must be a positive integer.');
  }

  const db = getFirestore();
  const courseRef = db.collection('courses').doc(data.courseId);
  const courseSnap = await courseRef.get();
  if (!courseSnap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  const now = FieldValue.serverTimestamp();
  const ref = await courseRef.collection('sessions').add({
    courseId: data.courseId,
    sessionNumber: data.sessionNumber,
    title: data.title.trim(),
    description: data.description.trim(),
    youtubeUrl: data.youtubeUrl,
    youtubeVideoId: extractYouTubeVideoId(data.youtubeUrl),
    duration: data.duration?.trim() ?? '',
    objectives: Array.isArray(data.objectives) ? data.objectives : [],
    ...(data.notes?.trim() ? { notes: data.notes.trim() } : {}),
    isPublished: Boolean(data.isPublished),
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
  });

  return { sessionId: ref.id };
});
