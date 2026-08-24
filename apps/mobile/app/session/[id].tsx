import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isSafeResourceUrl } from '@workspace/shared';
import { IconButton, Pill, ProgressBar } from '@/components/LearnlyUI';
import { SessionVideoPlayer } from '@/components/SessionVideoPlayer';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { getCourse, getCourseAccent, getPublishedSessions } from '@/lib/courses';

export default function SessionPlayerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id, courseId } = useLocalSearchParams<{ id: string; courseId: string }>();
  const { progress, markSessionComplete, setLastSession } = useLearnly();
  const [isSaving, setIsSaving] = useState(false);

  const { data: course, isLoading: isCourseLoading, isError: isCourseError } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => getCourse(courseId),
    enabled: !!courseId,
  });
  const { data: sessions = [], isLoading: isSessionsLoading, isError: isSessionsError } = useQuery({
    queryKey: ['sessions', courseId],
    queryFn: () => getPublishedSessions(courseId),
    enabled: !!courseId,
  });

  const sessionIndex = sessions.findIndex((item) => item.sessionId === id);
  const session = sessions[sessionIndex] ?? sessions[0];
  const nextSession = sessions[sessionIndex + 1];
  const isComplete = session ? (progress[courseId]?.completed.includes(session.sessionId) ?? false) : false;

  useEffect(() => {
    if (courseId && session) {
      setLastSession(courseId, session.sessionId).catch(() => undefined);
    }
  }, [courseId, session?.sessionId]);

  const progressLabel = useMemo(
    () => (session && course ? `${session.sessionNumber} of ${sessions.length}` : ''),
    [session, course, sessions.length],
  );

  if (isCourseLoading || isSessionsLoading) {
    return (
      <View style={[styles.container, styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // A genuine query failure must never look identical to "still loading" —
  // surfaced distinctly here rather than spinning forever.
  if (isCourseError || isSessionsError || !course || !session) {
    return (
      <View style={[styles.container, styles.loadingContainer, { backgroundColor: colors.background, paddingHorizontal: 32 }]}>
        <Feather name="alert-circle" size={28} color={colors.mutedForeground} />
        <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 15, color: colors.foreground, marginTop: 14, textAlign: 'center' }}>
          Couldn't load this session
        </Text>
        <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 13, color: colors.mutedForeground, marginTop: 6, textAlign: 'center' }}>
          Check your connection and try again.
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ marginTop: 20 }}>
          <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 13, color: colors.primaryStrong }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const accent = getCourseAccent(course.courseId);

  const completeSession = async () => {
    if (isComplete) return;
    setIsSaving(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await markSessionComplete(courseId, session.sessionId);
    setIsSaving(false);
  };

  const openNext = async () => {
    if (!nextSession) return;
    await setLastSession(courseId, nextSession.sessionId);
    router.replace({ pathname: '/session/[id]', params: { id: nextSession.sessionId, courseId } });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <IconButton icon="arrow-left" label="Go back" onPress={() => router.back()} />
          <View style={styles.headerCopy}><Text style={[styles.headerKicker, { color: colors.mutedForeground }]}>{course.title}</Text><Text style={[styles.headerProgress, { color: colors.foreground }]}>{progressLabel}</Text></View>
          {/* "More session options" (onPress: () => undefined) removed — it had
              no menu behind it. An inert spacer of the same footprint keeps the
              course title optically centred against the back button, which the
              space-between layout would otherwise skew. */}
          <View style={styles.headerSpacer} />
        </View>
        <SessionVideoPlayer videoId={session.youtubeVideoId} />
        {/* Re-validated here, not just trusted from Firestore — see
            packages/shared/src/resourceUrl.ts's own limitation note: this
            only confirms the URL's shape (https-only), not that the
            underlying Google Drive file is actually shared with this
            student — Drive's own sharing permissions are outside this
            app's control. */}
        {session.notesUrl && isSafeResourceUrl(session.notesUrl) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open session notes and resources"
            onPress={() => Linking.openURL(session.notesUrl!)}
            style={[styles.notesButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="file-text" size={16} color={colors.foreground} />
            <Text style={[styles.notesButtonText, { color: colors.foreground }]}>Session Notes &amp; Resources</Text>
            <Feather name="external-link" size={14} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
        <View style={styles.content}>
          <Pill label={`SESSION ${String(session.sessionNumber).padStart(2, '0')}`} tone={accent} />
          <Text style={[styles.title, { color: colors.foreground }]}>{session.title}</Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>{session.duration} · Video lesson</Text>
          <Text style={[styles.description, { color: colors.secondaryForeground }]}>{session.description}</Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>What you’ll learn</Text>
          <View style={styles.objectives}>
            {session.objectives.map((objective) => <View key={objective} style={styles.objectiveRow}><View style={[styles.objectiveDot, { backgroundColor: colors.primary }]} /><Text style={[styles.objectiveText, { color: colors.secondaryForeground }]}>{objective}</Text></View>)}
          </View>
          {session.notes ? (
            <View style={[styles.noteCard, { backgroundColor: colors.coralSoft }]}><Feather name="bookmark" size={17} color={colors.primaryStrong} /><View style={styles.noteCopy}><Text style={[styles.noteTitle, { color: colors.foreground }]}>Keep this in mind</Text><Text style={[styles.noteText, { color: colors.secondaryForeground }]}>{session.notes}</Text></View></View>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={isComplete ? 'Session completed' : 'Mark session as completed'} testID="mark-complete" disabled={isComplete || isSaving} onPress={completeSession} style={({ pressed }) => [styles.completeButton, { backgroundColor: isComplete ? colors.success : colors.navy, opacity: pressed || isSaving ? 0.78 : 1 }]}>
            <Feather name={isComplete ? 'check-circle' : 'check'} size={18} color={colors.white} />
            <Text style={[styles.completeText, { color: colors.white }]}>{isComplete ? 'Session completed' : isSaving ? 'Saving progress' : 'Mark as completed'}</Text>
          </Pressable>
          {nextSession ? <Pressable accessibilityRole="button" accessibilityLabel="Go to next session" onPress={openNext} style={styles.nextButton}><Text style={[styles.nextText, { color: colors.primaryStrong }]}>Next session</Text><Feather name="arrow-right" size={17} color={colors.primary} /></Pressable> : <View style={[styles.finishCard, { backgroundColor: colors.accent }]}><Feather name="award" size={19} color={colors.accentForeground} /><Text style={[styles.finishText, { color: colors.accentForeground }]}>You’ve reached the end of this course.</Text></View>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  headerCopy: { flex: 1, alignItems: 'center', paddingHorizontal: 10 },
  headerSpacer: { width: 42, height: 42 },
  headerKicker: { fontFamily: 'Inter_400Regular', fontSize: 10, maxWidth: 180, textAlign: 'center' },
  headerProgress: { fontFamily: 'Inter_700Bold', fontSize: 12, marginTop: 4 },
  notesButton: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 12, height: 44, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14 },
  notesButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 24 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 29, lineHeight: 34, letterSpacing: -0.9, marginTop: 12 },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 7 },
  description: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 22, marginTop: 16 },
  divider: { height: 1, marginVertical: 24 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 18, letterSpacing: -0.3 },
  objectives: { gap: 13, marginTop: 15 },
  objectiveRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  objectiveDot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  objectiveText: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, flex: 1 },
  noteCard: { borderRadius: 18, padding: 16, flexDirection: 'row', gap: 11, marginTop: 24 },
  noteCopy: { flex: 1 },
  noteTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  noteText: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 5 },
  completeButton: { height: 56, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 22 },
  completeText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  nextButton: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  nextText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  finishCard: { borderRadius: 17, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  finishText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, flex: 1 },
});
