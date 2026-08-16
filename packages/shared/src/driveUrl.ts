/**
 * Google Drive share-link normalization for course images.
 *
 * IMPORTANT LIMITATION, stated plainly: Firestore security rules have no
 * bearing on a Google Drive file's own sharing permissions. This function
 * only reshapes a URL the admin already pasted into a form a browser <img>
 * tag can actually render — it does not grant, request, revoke, or bypass
 * any Drive permission, and it cannot make a restricted file viewable. If
 * the underlying Drive file isn't shared as "Anyone with the link can view",
 * the browser still can't load it no matter how the URL is shaped; the
 * calling UI's own onError fallback (not this function) is what handles
 * that gracefully. See CourseCard.tsx / StudentCourseDetailPage.tsx for the
 * display-side fallback.
 *
 * Pure, dependency-free — safe to call from admin web (form normalization
 * before save) and from student-facing display code (defensive
 * re-normalization of any legacy/un-normalized value already in Firestore).
 * Idempotent: normalizing an already-normalized URL returns the same value.
 */

const DRIVE_FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;

function extractDriveFileId(parsed: URL): string | null {
  // https://drive.google.com/file/d/FILE_ID/view(?usp=sharing)
  const fileMatch = parsed.pathname.match(/^\/file\/d\/([^/]+)/);
  if (fileMatch && DRIVE_FILE_ID_PATTERN.test(fileMatch[1])) return fileMatch[1];

  // https://drive.google.com/open?id=FILE_ID
  // https://drive.google.com/uc?id=FILE_ID  (or ?export=view&id=FILE_ID)
  const idParam = parsed.searchParams.get('id');
  if (idParam && DRIVE_FILE_ID_PATTERN.test(idParam)) return idParam;

  return null;
}

/**
 * Converts a supported Google Drive sharing URL into a directly-renderable
 * image URL (`https://drive.google.com/uc?export=view&id=FILE_ID`). A plain
 * https URL that isn't a recognized Drive share link is returned unchanged
 * (so an ordinary image-CDN link keeps working exactly as before). Returns
 * null for empty input, non-https URLs, or anything that fails to parse as
 * a URL at all.
 */
export function normalizeCourseImageUrl(url: string | null | undefined): string | null {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;

  if (parsed.hostname.toLowerCase().replace(/^www\./, '') === 'drive.google.com') {
    const fileId = extractDriveFileId(parsed);
    if (fileId) return `https://drive.google.com/uc?export=view&id=${fileId}`;
    // A drive.google.com URL that doesn't match a known share-link shape —
    // don't guess; hand it back as-is rather than silently discarding it.
  }

  return trimmed;
}
