import { Feather } from '@expo/vector-icons';
import * as ScreenOrientation from 'expo-screen-orientation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from 'react-native-youtube-iframe';
import { useColors } from '@/hooks/useColors';

/**
 * Maps the YouTube IFrame API's onError string codes to a message safe to
 * show a student — never the raw code. See
 * https://developers.google.com/youtube/iframe_api_reference#onError
 *
 * IMPORTANT LIMITATION, stated plainly: 'embed_not_allowed' means the
 * video's OWNER has disabled playback on other apps/websites — a YouTube
 * policy decision Learnly has no ability to override, bypass, or work
 * around, and does not attempt to. The message says so plainly instead of
 * reading like a generic Learnly malfunction.
 */
function friendlyPlayerError(code: string): string {
  switch (code) {
    case 'video_not_found':
      return "This video isn't available anymore.";
    case 'embed_not_allowed':
      return 'This video cannot be embedded by the video owner.';
    case 'invalid_parameter':
      return 'This video link looks invalid.';
    case 'HTML5_error':
    default:
      return "This video can't be played right now.";
  }
}

const HORIZONTAL_MARGIN = 40; // matches the video card's marginHorizontal: 20 on each side
// How long to wait for onReady/onError before assuming the player itself
// failed to load (e.g. no network) rather than spinning forever.
const LOAD_TIMEOUT_MS = 12000;

/**
 * Embedded, in-app YouTube player for the session screen. Renders YouTube's
 * own IFrame player (play/pause/seek/volume come from YouTube's own control
 * bar — this app doesn't rebuild those), plus a Learnly-styled "Fullscreen"
 * button that opens a landscape-locked, in-app overlay. Playback never leaves
 * the app: no Linking.openURL, no "Open in YouTube" link, no navigation.
 *
 * `preventFullScreen` disables the iframe's own fullscreen affordance —
 * HTML5 fullscreen inside a mobile WebView is inconsistent across Android/iOS
 * — in favor of this component's own Modal + orientation lock, which is what
 * actually implements "fullscreen" here.
 */
export function SessionVideoPlayer({ videoId }: { videoId: string | null }) {
  const colors = useColors();
  const playerRef = useRef<YoutubeIframeRef | null>(null);
  const [playing, setPlaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const resumeAtRef = useRef(0);

  const windowWidth = Dimensions.get('window').width;
  const windowHeight = Dimensions.get('window').height;
  const inlineWidth = windowWidth - HORIZONTAL_MARGIN;
  const inlineHeight = inlineWidth * (9 / 16);
  // Fullscreen is landscape — the long edge of the device becomes the width.
  const fullscreenWidth = Math.max(windowWidth, windowHeight);
  const fullscreenHeight = Math.min(windowWidth, windowHeight);

  // Never leave the app stuck in a landscape lock if the student navigates
  // away (back button, tab switch) while fullscreen is still open.
  useEffect(() => {
    return () => {
      if (isFullscreen) {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
      }
    };
  }, [isFullscreen]);

  const onStateChange = useCallback((state: PLAYER_STATES) => {
    if (state === PLAYER_STATES.PLAYING) setPlaying(true);
    else if (state === PLAYER_STATES.PAUSED || state === PLAYER_STATES.ENDED) setPlaying(false);
  }, []);

  const onReady = useCallback(() => {
    setIsReady(true);
    if (resumeAtRef.current > 0) {
      playerRef.current?.seekTo(resumeAtRef.current, true);
      resumeAtRef.current = 0;
    }
  }, []);

  const onError = useCallback((code: string) => {
    setErrorMessage(friendlyPlayerError(code));
    setPlaying(false);
  }, []);

  // Neither onReady nor onError fires at all if the underlying WebView never
  // manages to load the player (e.g. no network) — without this, the
  // loading spinner would spin forever instead of surfacing a real error.
  useEffect(() => {
    if (!videoId || isReady || errorMessage) return;
    const timeoutId = setTimeout(() => {
      setErrorMessage("This video is taking too long to load. Check your connection and try again.");
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timeoutId);
  }, [videoId, isReady, errorMessage]);

  const setFullscreen = useCallback(async (next: boolean) => {
    // Best-effort: preserve playback position across the remount that
    // switching containers causes. If reading the time fails for any reason,
    // just resume from the start rather than blocking the fullscreen toggle.
    try {
      const time = await playerRef.current?.getCurrentTime();
      if (typeof time === 'number' && time > 0) resumeAtRef.current = time;
    } catch {
      // ignore — resume from 0
    }
    // Orientation locking is a mobile-only affordance; on web this either
    // no-ops or rejects depending on browser support, so it's non-fatal.
    try {
      await ScreenOrientation.lockAsync(
        next ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP,
      );
    } catch {
      // ignore — fullscreen still works without a forced orientation
    }
    setIsReady(false);
    setIsFullscreen(next);
  }, []);

  if (!videoId) {
    return (
      <View style={[styles.card, styles.center, { height: inlineHeight, backgroundColor: colors.navy }]}>
        <Feather name="alert-triangle" size={22} color={colors.white} />
        <Text style={[styles.errorText, { color: colors.white }]}>Video unavailable for this session.</Text>
      </View>
    );
  }

  const player = (
    <YoutubePlayer
      ref={playerRef}
      height={isFullscreen ? fullscreenHeight : inlineHeight}
      width={isFullscreen ? fullscreenWidth : inlineWidth}
      videoId={videoId}
      play={playing}
      onChangeState={onStateChange}
      onReady={onReady}
      onError={onError}
      initialPlayerParams={{ preventFullScreen: true, rel: false }}
      webViewProps={{ allowsInlineMediaPlayback: true }}
    />
  );

  return (
    <>
      <View style={[styles.card, { height: inlineHeight, backgroundColor: colors.navy }]}>
        {!isFullscreen ? player : null}
        {!isFullscreen && !isReady && !errorMessage ? (
          <View style={[StyleSheet.absoluteFillObject, styles.center]} pointerEvents="none">
            <ActivityIndicator color={colors.white} />
          </View>
        ) : null}
        {errorMessage ? (
          <View style={[StyleSheet.absoluteFillObject, styles.center, { paddingHorizontal: 24 }]}>
            <Feather name="alert-circle" size={22} color={colors.white} />
            <Text style={[styles.errorText, { color: colors.white }]}>{errorMessage}</Text>
            {/* The embedding-disabled case specifically has a real next step
                for a student (unlike a generic playback glitch) — the video
                owner made this decision, not Learnly, and only an admin
                swapping the video can fix it. */}
            {errorMessage.includes('cannot be embedded') ? (
              <Text style={[styles.errorHint, { color: 'rgba(255,255,255,0.6)' }]}>
                Please let your course administrator know so they can replace it with an embeddable video.
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {!errorMessage ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enter fullscreen"
          onPress={() => setFullscreen(true)}
          style={styles.fullscreenButton}
        >
          <Feather name="maximize" size={15} color={colors.primary} />
          <Text style={[styles.fullscreenText, { color: colors.primaryStrong }]}>Fullscreen</Text>
        </Pressable>
      ) : null}
      <Modal
        visible={isFullscreen}
        animationType="fade"
        supportedOrientations={['landscape', 'landscape-left', 'landscape-right']}
        onRequestClose={() => setFullscreen(false)}
      >
        <View style={styles.fullscreenContainer}>
          {isFullscreen ? player : null}
          {isFullscreen && !isReady && !errorMessage ? (
            <View style={[StyleSheet.absoluteFillObject, styles.center]} pointerEvents="none">
              <ActivityIndicator color={colors.white} />
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Exit fullscreen"
            onPress={() => setFullscreen(false)}
            style={styles.exitButton}
          >
            <Feather name="minimize" size={20} color={colors.white} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 20, borderRadius: 22, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, textAlign: 'center', marginTop: 10 },
  errorHint: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'center', marginTop: 6, maxWidth: 260 },
  fullscreenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginHorizontal: 20,
    marginTop: 10,
  },
  fullscreenText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  fullscreenContainer: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  exitButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
