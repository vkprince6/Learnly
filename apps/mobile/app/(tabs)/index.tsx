import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CourseArtwork, EmptyState, IconButton, Pill, ProgressBar, TopBar } from '@/components/LearnlyUI';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { getCourseAccent, getPublishedCourses, getPublishedSessions, type Course } from '@/lib/courses';

/** Shelf card with its own session-count query — shared cache with the Courses tab
 * and course detail screen via the ['sessions', courseId] query key. */
function ShelfCard({ course, onPress }: { course: Course; onPress: () => void }) {
  const colors = useColors();
  const { getCourseProgress, getCompletedCount } = useLearnly();
  const { data: sessions } = useQuery({
    queryKey: ['sessions', course.courseId],
    queryFn: () => getPublishedSessions(course.courseId),
  });
  const totalSessions = sessions?.length ?? 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${course.title}`} onPress={onPress} style={({ pressed }) => [styles.shelfCard, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.86 : 1 }]}>
      <CourseArtwork image={{ uri: course.thumbnailUrl }} height={104}>
        <View style={styles.shelfArtTop}><Pill label={course.category} tone={getCourseAccent(course.courseId)} /></View>
      </CourseArtwork>
      <View style={styles.shelfBody}>
        <Text style={[styles.shelfTitle, { color: colors.foreground }]} numberOfLines={2}>{course.title}</Text>
        <Text style={[styles.shelfMeta, { color: colors.mutedForeground }]}>{getCompletedCount(course.courseId)} of {totalSessions} sessions</Text>
        <View style={styles.shelfProgress}><ProgressBar progress={getCourseProgress(course.courseId, totalSessions)} /></View>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, getCourseProgress, getLastSessionId } = useLearnly();
  const { data: courses, isLoading, isError: isCoursesError } = useQuery({ queryKey: ['courses'], queryFn: getPublishedCourses });
  const featured = courses?.[0];
  const { data: featuredSessions, isError: isSessionsError } = useQuery({
    queryKey: ['sessions', featured?.courseId],
    queryFn: () => getPublishedSessions(featured!.courseId),
    enabled: !!featured,
  });
  const lastSessionId = featured ? getLastSessionId(featured.courseId) : undefined;
  const lastSession = featuredSessions?.find((session) => session.sessionId === lastSessionId) ?? featuredSessions?.[0];
  const featuredProgress = featured ? getCourseProgress(featured.courseId, featuredSessions?.length ?? 0) : 0;

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // A genuine query failure (permission-denied, network error, etc.) must never
  // look identical to "there's simply no content yet" — this was a real gap:
  // both previously fell through to the same infinite spinner. Surface it
  // plainly instead of hiding it, without exposing raw Firebase internals.
  if (isCoursesError || (featured && isSessionsError)) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, padding: 20, paddingTop: insets.top + 40 }]}>
        <EmptyState icon="alert-circle" title="Couldn't load your courses" description="Check your connection and try again in a moment." />
      </View>
    );
  }

  if (!featured || !lastSession) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, padding: 20, paddingTop: insets.top + 40 }]}>
        <TopBar title={`Good morning, ${user?.name.split(' ')[0] ?? 'there'}`} subtitle="A little progress goes a long way." />
        <View style={{ marginTop: 20 }}>
          <EmptyState icon="book-open" title="No courses yet" description="Your administrator hasn't published any courses yet — check back soon." />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 94 }]} showsVerticalScrollIndicator={false}>
        <TopBar title={`Good morning, ${user?.name.split(' ')[0] ?? 'there'}`} subtitle="A little progress goes a long way." right={<IconButton icon="bell" label="Notifications" onPress={() => undefined} />} />
        <View style={[styles.focusCard, { backgroundColor: colors.navy }]}>
          <View style={styles.focusCopy}>
            <Pill label="CONTINUE LEARNING" tone="coral" />
            <Text style={[styles.focusTitle, { color: colors.white }]}>{featured.title}</Text>
            <Text style={[styles.focusMeta, { color: 'rgba(255,255,255,0.64)' }]}>Session {lastSession.sessionNumber} · {lastSession.title}</Text>
            <View style={styles.focusProgress}><ProgressBar progress={featuredProgress} /><Text style={[styles.focusPercent, { color: colors.sage }]}>{featuredProgress}%</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Resume course" onPress={() => router.push({ pathname: '/session/[id]', params: { id: lastSession.sessionId, courseId: featured.courseId } })} style={({ pressed }) => [styles.resumeButton, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
              <Text style={[styles.resumeText, { color: colors.white }]}>Resume session</Text><Feather name="arrow-up-right" size={17} color={colors.white} />
            </Pressable>
          </View>
          <View style={[styles.focusNumber, { borderColor: 'rgba(187,211,199,0.3)' }]}><Text style={[styles.focusNumberText, { color: colors.sage }]}>{String(lastSession.sessionNumber).padStart(2, '0')}</Text><Text style={[styles.focusNumberLabel, { color: 'rgba(255,255,255,0.54)' }]}>SESSION</Text></View>
        </View>
        <View style={styles.sectionHeader}><View><Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your learning shelf</Text><Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>Keep the momentum going</Text></View><Pressable onPress={() => router.push('/(tabs)/courses')} accessibilityRole="button"><Text style={[styles.seeAll, { color: colors.primary }]}>See all</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalCourses}>
          {(courses ?? []).map((course) => (
            <ShelfCard key={course.courseId} course={course} onPress={() => router.push({ pathname: '/course/[id]', params: { id: course.courseId } })} />
          ))}
        </ScrollView>
        <View style={styles.sectionHeader}><View><Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your rhythm</Text><Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>A quick look at the last 7 days</Text></View></View>
        <View style={[styles.rhythmCard, { backgroundColor: colors.card, borderColor: colors.border }]}><View style={styles.rhythmCopy}><Text style={[styles.rhythmNumber, { color: colors.foreground }]}>3</Text><Text style={[styles.rhythmLabel, { color: colors.mutedForeground }]}>sessions completed</Text></View><View style={styles.weekBars}>{[0.42, 0.7, 0.3, 0.92, 0.56, 0.24, 0.8].map((height, index) => <View key={index} style={styles.dayBar}><View style={[styles.dayTrack, { backgroundColor: colors.muted }]}><View style={[styles.dayFill, { height: `${height * 100}%`, backgroundColor: index === 3 ? colors.primary : colors.sage }]} /></View><Text style={[styles.dayLabel, { color: colors.mutedForeground }]}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</Text></View>)}</View></View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 }, content: { paddingHorizontal: 20, gap: 24 }, focusCard: { minHeight: 258, borderRadius: 26, padding: 20, flexDirection: 'row', overflow: 'hidden' }, focusCopy: { flex: 1, zIndex: 1 }, focusTitle: { fontFamily: 'Inter_700Bold', fontSize: 24, lineHeight: 28, letterSpacing: -0.8, marginTop: 18, maxWidth: 240 }, focusMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 8, maxWidth: 220 }, focusProgress: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, maxWidth: 225 }, focusPercent: { fontFamily: 'Inter_700Bold', fontSize: 12 }, resumeButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginTop: 20 }, resumeText: { fontFamily: 'Inter_700Bold', fontSize: 12 }, focusNumber: { width: 86, height: 86, borderWidth: 1, borderRadius: 43, alignItems: 'center', justifyContent: 'center', marginTop: 6 }, focusNumberText: { fontFamily: 'Inter_700Bold', fontSize: 28, letterSpacing: -1 }, focusNumberLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.1, marginTop: 2 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.4 }, sectionSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 4 }, seeAll: { fontFamily: 'Inter_700Bold', fontSize: 12 }, horizontalCourses: { gap: 14 }, shelfCard: { width: 214, borderWidth: 1, borderRadius: 20, overflow: 'hidden' }, shelfArtTop: { padding: 12 }, shelfBody: { padding: 14 }, shelfTitle: { fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 19 }, shelfMeta: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 7 }, shelfProgress: { marginTop: 14 }, rhythmCard: { borderWidth: 1, borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, rhythmCopy: { width: 90 }, rhythmNumber: { fontFamily: 'Inter_700Bold', fontSize: 36, letterSpacing: -1.2 }, rhythmLabel: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15, marginTop: 2 }, weekBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, height: 86 }, dayBar: { alignItems: 'center', gap: 7 }, dayTrack: { height: 62, width: 9, borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' }, dayFill: { width: '100%', borderRadius: 8 }, dayLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
});
