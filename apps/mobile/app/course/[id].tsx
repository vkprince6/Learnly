import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CourseArtwork, IconButton, Pill, ProgressBar } from '@/components/LearnlyUI';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { getCourse, getCourseAccent, getPublishedSessions } from '@/lib/courses';

export default function CourseDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { progress, getCourseProgress, getCompletedCount, setLastSession } = useLearnly();

  const { data: course, isLoading: isCourseLoading, isError: isCourseError } = useQuery({
    queryKey: ['course', id],
    queryFn: () => getCourse(id),
    enabled: !!id,
  });
  const { data: sessions = [], isLoading: isSessionsLoading, isError: isSessionsError } = useQuery({
    queryKey: ['sessions', id],
    queryFn: () => getPublishedSessions(id),
    enabled: !!id,
  });

  if (isCourseLoading || isSessionsLoading) {
    return (
      <View style={[styles.container, styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // A genuine query failure (or a course that's since been unpublished/deleted)
  // must never look identical to "still loading" — surfaced distinctly here
  // rather than spinning forever.
  if (isCourseError || isSessionsError || !course) {
    return (
      <View style={[styles.container, styles.loadingContainer, { backgroundColor: colors.background, paddingHorizontal: 32 }]}>
        <Feather name="alert-circle" size={28} color={colors.mutedForeground} />
        <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 15, color: colors.foreground, marginTop: 14, textAlign: 'center' }}>
          Couldn't load this course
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

  const completed = progress[course.courseId]?.completed ?? [];
  const courseProgress = getCourseProgress(course.courseId, sessions.length);
  const accent = getCourseAccent(course.courseId);

  const openSession = async (sessionId: string) => {
    await setLastSession(course.courseId, sessionId);
    router.push({ pathname: '/session/[id]', params: { id: sessionId, courseId: course.courseId } });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <CourseArtwork image={{ uri: course.thumbnailUrl }} height={252}>
            {/* The "Save course" bookmark (onPress: () => undefined) is removed
                — there is no saved/bookmarked-courses feature in the data model
                (Firestore or AsyncStorage), so it could never have done
                anything. Back navigation is unchanged. */}
            <View style={[styles.heroTop, { paddingTop: insets.top + 12 }]}>
              <IconButton icon="arrow-left" label="Go back" onPress={() => router.back()} filled />
            </View>
          </CourseArtwork>
          <View style={styles.heroCopy}>
            <Pill label={course.category} tone={accent} />
            <Text style={[styles.title, { color: colors.foreground }]}>{course.title}</Text>
            <Text style={[styles.instructor, { color: colors.mutedForeground }]}>with {course.instructor} · {sessions.length} sessions</Text>
            <Text style={[styles.description, { color: colors.secondaryForeground }]}>{course.description}</Text>
            <View style={styles.progressTop}><Text style={[styles.progressText, { color: colors.foreground }]}>{getCompletedCount(course.courseId)} of {sessions.length} complete</Text><Text style={[styles.progressPercent, { color: colors.primaryStrong }]}>{courseProgress}%</Text></View>
            <ProgressBar progress={courseProgress} height={8} />
          </View>
        </View>
        <View style={styles.sessionHeader}><Text style={[styles.sessionTitle, { color: colors.foreground }]}>Course sessions</Text><Text style={[styles.sessionCount, { color: colors.mutedForeground }]}>{sessions.length} lessons</Text></View>
        <View style={styles.sessionList}>
          {sessions.map((session) => {
            const isComplete = completed.includes(session.sessionId);
            return (
              <Pressable key={session.sessionId} accessibilityRole="button" accessibilityLabel={`Open session ${session.sessionNumber}, ${session.title}`} testID={`session-row-${session.sessionId}`} onPress={() => openSession(session.sessionId)} style={({ pressed }) => [styles.sessionRow, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.82 : 1 }]}>
                <View style={[styles.sessionNumber, { backgroundColor: isComplete ? colors.success : colors.secondary }]}>{isComplete ? <Feather name="check" size={15} color={colors.white} /> : <Text style={[styles.sessionNumberText, { color: colors.secondaryForeground }]}>{String(session.sessionNumber).padStart(2, '0')}</Text>}</View>
                <View style={styles.sessionCopy}><Text style={[styles.sessionName, { color: colors.foreground }]} numberOfLines={2}>{session.title}</Text><Text style={[styles.sessionMeta, { color: colors.mutedForeground }]}>{session.duration} · YouTube lesson</Text></View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { alignItems: 'center', justifyContent: 'center' },
  hero: {},
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  heroCopy: { paddingHorizontal: 20, paddingTop: 20, gap: 10 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 29, lineHeight: 34, letterSpacing: -1 },
  instructor: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  description: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21, marginTop: 3 },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  progressText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  progressPercent: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  sessionHeader: { paddingHorizontal: 20, marginTop: 28, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sessionTitle: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.4 },
  sessionCount: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  sessionList: { paddingHorizontal: 20, gap: 10, marginTop: 13 },
  sessionRow: { minHeight: 76, borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  sessionNumber: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sessionNumberText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  sessionCopy: { flex: 1 },
  sessionName: { fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 18 },
  sessionMeta: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 4 },
});
