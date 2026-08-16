// Loads YouTube's official, free, no-API-key-required IFrame Player API
// script (https://www.youtube.com/iframe_api) exactly once per page,
// regardless of how many player instances mount/unmount. Needed (instead of
// a plain <iframe src="…/embed/…">) specifically to get a real onError
// callback — a raw iframe has no way to detect "embedding disabled by the
// video owner" at all; YouTube just renders its own fallback UI silently
// inside the (still successfully-loading) iframe. See YouTubeEmbed.tsx.
let apiPromise: Promise<typeof window.YT> | null = null;

export function loadYouTubeIframeApi(): Promise<typeof window.YT> {
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve(window.YT);
      return;
    }
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT);
    };
    if (!document.getElementById('youtube-iframe-api')) {
      const script = document.createElement('script');
      script.id = 'youtube-iframe-api';
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

/**
 * Maps the YouTube IFrame API's numeric onError codes to a message safe to
 * show a user — never the raw code. See
 * https://developers.google.com/youtube/iframe_api_reference#onError
 * Shared by the student player (YouTubeEmbed.tsx) and the admin session
 * form's live embeddability check (useYouTubeEmbedCheck.ts) so the wording
 * a student sees and the warning an admin sees for the same failure agree.
 *
 * IMPORTANT LIMITATION, stated plainly: 101/150 mean the video's OWNER has
 * disabled playback on other websites — a YouTube policy decision Learnly
 * has no ability to override, bypass, or work around, and does not attempt
 * to. This message explains that plainly instead of pretending it's a
 * generic Learnly error.
 */
export function friendlyPlayerError(code: number): string {
  switch (code) {
    case 2:
      return 'This video link looks invalid.';
    case 100:
      return "This video isn't available anymore.";
    case 101:
    case 150:
      return 'This video cannot be embedded by the video owner.';
    case 5:
    default:
      return "This video can't be played right now.";
  }
}

declare global {
  interface Window {
    YT: {
      Player: new (
        el: HTMLElement | string,
        options: {
          videoId: string;
          host?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onError?: (event: { data: number }) => void;
            onStateChange?: (event: { data: number }) => void;
          };
        },
      ) => { destroy: () => void };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}
