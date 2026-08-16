/**
 * Validates an optional external resource URL — session "Notes / Resources"
 * links (Google Drive docs/PDFs/folders, etc.) and, defensively, any other
 * user-provided URL that ends up in an href or window navigation.
 *
 * Deliberately permissive on *which* https host is allowed — Drive is the
 * documented/expected case, but nothing in the product requirement demands
 * locking this to drive.google.com only. The actual security boundary is
 * the scheme check below: https-only, which unconditionally rejects
 * `javascript:`, `data:`, `file:`, `blob:`, and every other scheme,
 * regardless of host — the same class of check firestore.rules
 * independently re-enforces server-side (see the sessions/{sessionId}
 * create/update rules), so a bypassed/forged client call is still denied.
 *
 * IMPORTANT LIMITATION, stated plainly: this only validates the URL's
 * *shape*. It has no bearing on the target Google Drive file's own sharing
 * permissions — see driveUrl.ts's own limitation note. A student who can
 * read the session may still hit Drive's own "request access" screen if
 * the file isn't shared as "Anyone with the link."
 */
export function isSafeResourceUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true; // optional field — empty is valid, means "no resource"
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  return parsed.protocol === 'https:';
}
