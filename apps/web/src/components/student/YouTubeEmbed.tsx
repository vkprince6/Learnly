import { useEffect, useRef, useState } from 'react';
import { friendlyPlayerError, loadYouTubeIframeApi } from '@/lib/youtubeIframeApi';

// How long to wait for either onReady or onError before assuming the
// player/API script itself failed to load (e.g. no network) rather than
// spinning forever — the "network/loading failure" state section 14 asks
// for, which a bare onLoad-only iframe has no way to detect at all.
const LOAD_TIMEOUT_MS = 12000;

/**
 * Embedded, in-app YouTube player for Student Web's session page, built on
 * the official YouTube IFrame Player API (https://www.youtube.com/iframe_api
 * — free, no API key, no billing) rather than a bare <iframe src="…">. The
 * plain-iframe version this replaces had no way to detect "embedding
 * disabled by the owner" at all — YouTube just silently renders its own
 * "Watch on YouTube" fallback *inside* the (still successfully-loading)
 * iframe, which reads as a Learnly bug rather than a YouTube/owner policy.
 * The real API's onError event lets Learnly show its own clear message
 * instead, covering that confusing fallback rather than trying to suppress
 * or manipulate it (which isn't possible and isn't attempted).
 *
 * play/pause/seek/volume/fullscreen still come entirely from YouTube's own
 * embedded player chrome once a video loads successfully — this component
 * doesn't rebuild those, same as before.
 */
export function YouTubeEmbed({ videoId, title }: { videoId: string | null; title: string }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<{ destroy: () => void } | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!videoId || !wrapperRef.current) return;
    let cancelled = false;
    setIsReady(false);
    setErrorMessage(null);

    const target = document.createElement('div');
    wrapperRef.current.replaceChildren(target);

    const timeoutId = window.setTimeout(() => {
      if (!cancelled) setErrorMessage("This video is taking too long to load. Check your connection and try again.");
    }, LOAD_TIMEOUT_MS);

    loadYouTubeIframeApi().then((YT) => {
      if (cancelled) return;
      playerRef.current = new YT.Player(target, {
        videoId,
        playerVars: { rel: 0 },
        events: {
          onReady: () => {
            if (cancelled) return;
            window.clearTimeout(timeoutId);
            setIsReady(true);
            const iframe = wrapperRef.current?.querySelector('iframe');
            if (iframe) Object.assign(iframe.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', border: '0' });
          },
          onError: (event) => {
            if (cancelled) return;
            window.clearTimeout(timeoutId);
            setErrorMessage(friendlyPlayerError(event.data));
          },
        },
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId]);

  if (!videoId) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg bg-navy px-6 text-center">
        <span aria-hidden className="text-2xl">⚠</span>
        <p className="text-sm font-medium text-white">Video unavailable for this session.</p>
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-navy" aria-label={title || 'Session video'}>
      <div ref={wrapperRef} className="absolute inset-0 h-full w-full" />
      {!isReady && !errorMessage ? (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
        </div>
      ) : null}
      {errorMessage ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-navy px-6 text-center">
          <span aria-hidden className="text-2xl">⚠</span>
          <p className="text-sm font-medium text-white">{errorMessage}</p>
          {/* The embedding-disabled case specifically has a real next step
              for a student (unlike a generic playback glitch) — the video
              owner made this decision, not Learnly, and only an admin
              swapping the video can fix it. */}
          {errorMessage.includes('cannot be embedded') ? (
            <p className="max-w-xs text-xs text-white/60">
              Please let your course administrator know so they can replace it with an embeddable video.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
