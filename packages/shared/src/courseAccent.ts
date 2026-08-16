/**
 * Deterministic accent tone so the same course always renders the same coral/sage
 * accent across screens (mobile and web) — replaces hand-assigned mock accents.
 * Never stored in Firestore; purely a presentation-layer derivation.
 */
export function getCourseAccent(courseId: string): 'coral' | 'sage' {
  let hash = 0;
  for (let i = 0; i < courseId.length; i += 1) {
    hash = (hash * 31 + courseId.charCodeAt(i)) >>> 0;
  }
  return hash % 2 === 0 ? 'coral' : 'sage';
}
