/**
 * Preview only — a thumbnail image (served by YouTube's own CDN) plus a link
 * that opens the video on youtube.com in a new tab. Learnly never downloads,
 * proxies, or embeds a playable video; this component only ever renders a
 * static <img> and an <a>, matching the same "link out to YouTube" approach
 * the mobile session player uses.
 */
export function YouTubePreview({ videoId, title }: { videoId: string; title: string }) {
  return (
    <a
      href={`https://www.youtube.com/watch?v=${videoId}`}
      target="_blank"
      rel="noreferrer"
      className="group flex items-center gap-3 rounded-md border border-border bg-white p-2 transition hover:border-primary"
    >
      <img
        src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`}
        alt={`${title} thumbnail`}
        className="h-14 w-24 shrink-0 rounded object-cover"
      />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{title || 'Untitled session'}</p>
        <p className="text-xs text-muted-foreground group-hover:text-primary">Open on YouTube ↗</p>
      </div>
    </a>
  );
}
