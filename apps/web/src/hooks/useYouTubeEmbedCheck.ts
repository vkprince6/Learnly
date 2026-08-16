import { useEffect, useState } from 'react';
import { friendlyPlayerError, loadYouTubeIframeApi } from '@/lib/youtubeIframeApi';

const CHECK_TIMEOUT_MS = 10000;

export type EmbedCheckStatus = 'idle' | 'checking' | 'ok' | 'error';

/**
 * Admin-only, before-you-publish embeddability probe — mounts a real
 * (off-screen, never shown) YouTube IFrame Player instance purely to read
 * its onReady/onError events, the same technique the student-facing
 * YouTubeEmbed.tsx uses for its live player. This is what lets the Session
 * form warn an admin *before* saving that a video's owner has disabled
 * embedding, rather than a student discovering it later. No YouTube Data
 * API, no API key — the free, public IFrame Player API only.
 *
 * IMPORTANT LIMITATION: this proves embedding is *currently* possible (or
 * not) at the moment the admin checks it — YouTube owners can disable
 * embedding at any later time, which this check obviously can't predict.
 * "If actual embed availability cannot be determined until playback" (a
 * genuinely transient failure, or the check timing out) is reported as
 * `status: 'error'` with a message that says so, never silently treated as
 * "it's fine."
 */
export function useYouTubeEmbedCheck(videoId: string | null): { status: EmbedCheckStatus; message: string | null } {
  const [status, setStatus] = useState<EmbedCheckStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!videoId) {
      setStatus('idle');
      setMessage(null);
      return;
    }
    let cancelled = false;
    setStatus('checking');
    setMessage(null);

    // Off-screen probe target — never appended visibly; this only ever
    // reads player events, it doesn't give the admin a playable preview
    // here (YouTubePreview.tsx's thumbnail+link already covers "let the
    // admin glance at what video this is").
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:200px;height:113px;';
    document.body.appendChild(probe);

    let player: { destroy: () => void } | null = null;
    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        setStatus('error');
        setMessage("Couldn't verify this video right now — check your connection and try again.");
      }
    }, CHECK_TIMEOUT_MS);

    loadYouTubeIframeApi().then((YT) => {
      if (cancelled) return;
      player = new YT.Player(probe, {
        videoId,
        events: {
          onReady: () => {
            if (cancelled) return;
            window.clearTimeout(timeoutId);
            setStatus('ok');
          },
          onError: (event) => {
            if (cancelled) return;
            window.clearTimeout(timeoutId);
            setStatus('error');
            setMessage(friendlyPlayerError(event.data));
          },
        },
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      player?.destroy();
      probe.remove();
    };
  }, [videoId]);

  return { status, message };
}
