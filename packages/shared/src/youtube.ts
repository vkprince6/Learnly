/**
 * YouTube URL validation/extraction. Learnly never downloads or bundles video —
 * sessions only ever store the source URL plus this extracted ID, used purely to
 * embed/link to the video on YouTube's own servers.
 *
 * Pure, dependency-free — safe to call from admin web (client-side form
 * validation) AND from a Cloud Function (server-side re-validation before write).
 */

// Real YouTube video IDs are always exactly 11 characters from this alphabet.
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts the video ID from a YouTube URL, or returns null if the URL isn't a
 * recognized YouTube video link. Supports:
 *   - https://www.youtube.com/watch?v=VIDEO_ID (plus extra query params, e.g. &t=30s)
 *   - https://youtu.be/VIDEO_ID
 *   - https://www.youtube.com/live/VIDEO_ID
 *   - https://www.youtube.com/embed/VIDEO_ID
 *   - https://www.youtube.com/shorts/VIDEO_ID (bonus — same shape as embed/live)
 *   - m.youtube.com / youtube-nocookie.com host variants
 */
export function extractYouTubeVideoId(url: string): string | null {
  if (!url) return null;

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\.|^m\./, '');
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = parsed.pathname.slice(1).split('/')[0] || null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/embed/')) {
      candidate = parsed.pathname.slice('/embed/'.length).split('/')[0] || null;
    } else if (parsed.pathname.startsWith('/live/')) {
      candidate = parsed.pathname.slice('/live/'.length).split('/')[0] || null;
    } else if (parsed.pathname.startsWith('/shorts/')) {
      candidate = parsed.pathname.slice('/shorts/'.length).split('/')[0] || null;
    }
  }

  if (!candidate || !VIDEO_ID_PATTERN.test(candidate)) return null;
  return candidate;
}

/** True if the URL is a recognized YouTube video link with a valid video ID. */
export function isValidYouTubeUrl(url: string): boolean {
  return extractYouTubeVideoId(url) !== null;
}
