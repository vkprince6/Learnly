import { extractYouTubeVideoId, isValidYouTubeUrl } from '@workspace/shared/lib/youtube';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import '../lib/admin';
import { assertIsAdmin } from '../lib/auth';

const EDITABLE_FIELDS = [
  'sessionNumber',
  'title',
  'description',
  'youtubeUrl',
  'duration',
  'objectives',
  'notes',
  'isPublished',
] as const;

interface UpdateSessionRequest {
  courseId: string;
  sessionId: string;
  patch: Partial<Record<(typeof EDITABLE_FIELDS)[number], unknown>>;
}

export const updateSession = onCall({ region: 'asia-south1' }, async (request) => {
  assertIsAdmin(request);
  const data = request.data as Partial<UpdateSessionRequest>;

  if (!data?.courseId || !data?.sessionId || typeof data.patch !== 'object' || data.patch === null) {
    throw new HttpsError('invalid-argument', 'courseId, sessionId, and patch are required.');
  }

  const patch: Record<string, unknown> = {};
  for (const key of EDITABLE_FIELDS) {
    if (key in data.patch) patch[key] = data.patch[key];
  }
  if (Object.keys(patch).length === 0) {
    throw new HttpsError('invalid-argument', 'patch must include at least one editable field.');
  }

  if ('youtubeUrl' in patch) {
    const url = patch.youtubeUrl;
    if (typeof url !== 'string' || !isValidYouTubeUrl(url)) {
      throw new HttpsError('invalid-argument', 'youtubeUrl is not a recognized YouTube video link.');
    }
    patch.youtubeVideoId = extractYouTubeVideoId(url);
  }

  const db = getFirestore();
  const ref = db.collection('courses').doc(data.courseId).collection('sessions').doc(data.sessionId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Session not found.');
  }

  await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});
