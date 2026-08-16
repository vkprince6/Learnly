/** Small, dependency-free progress bar — mirrors apps/mobile's ProgressBar
 * (components/LearnlyUI) visually (primary fill on a muted track) without
 * sharing code, the same "shared tokens, not shared components" split the
 * rest of this app already follows between mobile and web. */
export function ProgressBar({ progress, height = 6 }: { progress: number; height?: number }) {
  const clamped = Math.max(0, Math.min(100, progress));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className="w-full overflow-hidden rounded-full bg-muted"
      style={{ height }}
    >
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${clamped}%` }} />
    </div>
  );
}
