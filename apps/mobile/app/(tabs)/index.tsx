import { Feather } from '@expo/vector-icons';
import { useQueries, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CourseArtwork, EmptyState, Pill, ProgressBar, TopBar } from '@/components/LearnlyUI';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { getCourseAccent, getPublishedCourses, getPublishedSessions, type Course, type Session } from '@/lib/courses';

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
  const { user, getCourseProgress, getCompletedCount, getLastSessionId } = useLearnly();
  const { data: courses, isLoading: isCoursesLoading, isError: isCoursesError } = useQuery({ queryKey: ['courses'], queryFn: getPublishedCourses });

  // Fix (Phase 3, mobile stabilization) — this screen previously used courses[0]
  // as the "Continue Learning" course with no guarantee it actually had any
  // published sessions. A published course with zero published sessions is a
  // perfectly normal, realistic admin state (e.g. a course published before its
  // first session), and it made the WHOLE Home screen fall back to "No courses
  // yet" even when other courses had real, usable content — reproduced and
  // root-caused directly against real data, not assumed.
  //
  // Fetches sessions for every published course in parallel (same useQueries
  // pattern already used on the Courses tab and Profile screen for this exact
  // multi-course purpose — course lists here are always small) and picks the
  // best REAL candidate: prefer a course the student has already started (has a
  // tracked last session) that's still usable, otherwise the first course in
  // list order that has at least one published session. No course ID is ever
  // hardcoded.
  const sessionQueries = useQueries({
    queries: (courses ?? []).map((course) => ({
      queryKey: ['sessions', course.courseId],
      queryFn: () => getPublishedSessions(course.courseId),
    })),
  });
  const coursesLoaded = !!courses;
  const isSessionsLoading = coursesLoaded && sessionQueries.some((q) => q.isLoading);
  // Only a hard error if we have courses but EVERY session query failed — a
  // single course's fetch failing shouldn't hide other courses that loaded fine.
  const isSessionsError = coursesLoaded && courses!.length > 0 && sessionQueries.length > 0 && sessionQueries.every((q) => q.isError);

  const usableCourses = (courses ?? [])
    .map((course, index) => ({ course, sessions: sessionQueries[index]?.data }))
    .filter((entry): entry is { course: Course; sessions: Session[] } => !!entry.sessions && entry.sessions.length > 0);
  const startedCourse = usableCourses.find((entry) => !!getLastSessionId(entry.course.courseId));
  const featuredEntry = startedCourse ?? usableCourses[0];
  const featured = featuredEntry?.course;
  const featuredSessions = featuredEntry?.sessions;

  const lastSessionId = featured ? getLastSessionId(featured.courseId) : undefined;
  const lastSession = featuredSessions?.find((session) => session.sessionId === lastSessionId) ?? featuredSessions?.[0];
  const featuredProgress = featured ? getCourseProgress(featured.courseId, featuredSessions?.length ?? 0) : 0;

  // Real, derived-from-actual-progress figures for the summary card below.
  // Counts only courses that have published sessions, so the denominator can
  // never include content the student cannot actually open.
  const completedSessions = usableCourses.reduce((sum, entry) => sum + getCompletedCount(entry.course.courseId), 0);
  const totalSessions = usableCourses.reduce((sum, entry) => sum + entry.sessions.length, 0);
  const startedCount = usableCourses.filter((entry) => getCompletedCount(entry.course.courseId) > 0 || !!getLastSessionId(entry.course.courseId)).length;
  const overallPercent = totalSessions ? Math.round((completedSessions / totalSessions) * 100) : 0;

  if (isCoursesLoading || isSessionsLoading) {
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
  if (isCoursesError || isSessionsError) {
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
        {/* The header previously carried a "Notifications" bell whose onPress was
            `() => undefined` — a visible control that silently did nothing. There
            is no notifications feature anywhere in this app (no data model, no
            screen), so the affordance is removed rather than faked. */}
        <TopBar title={`Good morning, ${user?.name.split(' ')[0] ?? 'there'}`} subtitle="A little progress goes a long way." />
        <View style={[styles.focusCard, { backgroundColor: colors.navy }]}>
          <View style={styles.focusCopy}>
            <Pill label="CONTINUE LEARNING" tone="coral" />
            <Text style={[styles.focusTitle, { color: colors.white }]}>{featured.title}</Text>
            <Text style={[styles.focusMeta, { color: 'rgba(255,255,255,0.64)' }]}>Session {lastSession.sessionNumber} · {lastSession.title}</Text>
            <View style={styles.focusProgress}><ProgressBar progress={featuredProgress} onDark /><Text style={[styles.focusPercent, { color: colors.cream }]}>{featuredProgress}%</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Resume course" onPress={() => router.push({ pathname: '/session/[id]', params: { id: lastSession.sessionId, courseId: featured.courseId } })} style={({ pressed }) => [styles.resumeButton, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
              <Text style={[styles.resumeText, { color: colors.primaryForeground }]}>Resume session</Text><Feather name="arrow-up-right" size={17} color={colors.primaryForeground} />
            </Pressable>
          </View>
          <View style={[styles.focusNumber, { borderColor: 'rgba(247,224,197,0.32)' }]}><Text style={[styles.focusNumberText, { color: colors.cream }]}>{String(lastSession.sessionNumber).padStart(2, '0')}</Text><Text style={[styles.focusNumberLabel, { color: 'rgba(255,255,255,0.54)' }]}>SESSION</Text></View>
        </View>
        <View style={styles.sectionHeader}><View><Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your learning shelf</Text><Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>Keep the momentum going</Text></View><Pressable onPress={() => router.push('/(tabs)/courses')} accessibilityRole="button"><Text style={[styles.seeAll, { color: colors.primaryStrong }]}>See all</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalCourses}>
          {(courses ?? []).map((course) => (
            <ShelfCard key={course.courseId} course={course} onPress={() => router.push({ pathname: '/course/[id]', params: { id: course.courseId } })} />
          ))}
        </ScrollView>
        {/* This section previously rendered a "Your rhythm — last 7 days" bar
            chart from a hardcoded array ([0.42, 0.7, …]) with a literal "3
            sessions completed" — fabricated data presented to the student as if
            it were their own activity. The stored progress model
            (AsyncStorage: { completed: string[], lastSessionId }) has no
            per-day timestamps, so a real 7-day chart is not derivable without
            changing the data model. Replaced with a summary built entirely from
            values that ARE real: completed sessions, courses started, and
            overall completion across every published course. */}
        <View style={styles.sectionHeader}><View><Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your progress</Text><Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>Across every published course</Text></View></View>
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryNumber, { color: colors.foreground }]}>{completedSessions}</Text>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>sessions{'\n'}completed</Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryNumber, { color: colors.foreground }]}>{startedCount}</Text>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>courses{'\n'}started</Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryNumber, { color: colors.primaryStrong }]}>{overallPercent}%</Text>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>overall{'\n'}complete</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 }, content: { paddingHorizontal: 20, gap: 24 }, focusCard: { minHeight: 258, borderRadius: 26, padding: 20, flexDirection: 'row', overflow: 'hidden' }, focusCopy: { flex: 1, zIndex: 1 }, focusTitle: { fontFamily: 'Inter_700Bold', fontSize: 24, lineHeight: 28, letterSpacing: -0.8, marginTop: 18, maxWidth: 240 }, focusMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 8, maxWidth: 220 }, focusProgress: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, maxWidth: 225 }, focusPercent: { fontFamily: 'Inter_700Bold', fontSize: 12 }, resumeButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginTop: 20 }, resumeText: { fontFamily: 'Inter_700Bold', fontSize: 12 }, focusNumber: { width: 86, height: 86, borderWidth: 1, borderRadius: 43, alignItems: 'center', justifyContent: 'center', marginTop: 6 }, focusNumberText: { fontFamily: 'Inter_700Bold', fontSize: 28, letterSpacing: -1 }, focusNumberLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.1, marginTop: 2 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.4 }, sectionSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 4 }, seeAll: { fontFamily: 'Inter_700Bold', fontSize: 12 }, horizontalCourses: { gap: 14 }, shelfCard: { width: 214, borderWidth: 1, borderRadius: 20, overflow: 'hidden' }, shelfArtTop: { padding: 12 }, shelfBody: { padding: 14 }, shelfTitle: { fontFamily: 'Inter_700Bold', fontSize: 15, lineHeight: 19 }, shelfMeta: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 7 }, shelfProgress: { marginTop: 14 }, summaryCard: { borderWidth: 1, borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center' }, summaryItem: { flex: 1, alignItems: 'center', gap: 6 }, summaryNumber: { fontFamily: 'Inter_700Bold', fontSize: 28, letterSpacing: -1 }, summaryLabel: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15, textAlign: 'center' }, summaryDivider: { width: 1, alignSelf: 'stretch', marginVertical: 2 },
});
