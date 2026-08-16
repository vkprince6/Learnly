import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CourseCard, EmptyState, IconButton, TopBar } from '@/components/LearnlyUI';
import { useColors } from '@/hooks/useColors';
import { getCourseAccent, getPublishedCourses, getPublishedSessions, type Course } from '@/lib/courses';

/** One course's card, with its own session-count query — this query key
 * (['sessions', courseId]) is shared via React Query's cache with the course detail
 * and session player screens, so it's only ever actually fetched once. */
function CourseListItem({ course, onPress }: { course: Course; onPress: () => void }) {
  const { data: sessions } = useQuery({
    queryKey: ['sessions', course.courseId],
    queryFn: () => getPublishedSessions(course.courseId),
  });
  return (
    <CourseCard
      course={{
        id: course.courseId,
        title: course.title,
        category: course.category,
        instructor: course.instructor,
        image: { uri: course.thumbnailUrl },
        totalSessions: sessions?.length ?? 0,
        accent: getCourseAccent(course.courseId),
      }}
      onPress={onPress}
    />
  );
}

export default function CoursesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { data: courses, isLoading, isError } = useQuery({ queryKey: ['courses'], queryFn: getPublishedCourses });

  const filtered = useMemo(
    () => (courses ?? []).filter((course) => `${course.title} ${course.category}`.toLowerCase().includes(search.toLowerCase())),
    [courses, search],
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 94 }]} showsVerticalScrollIndicator={false}>
        <TopBar title="Course library" subtitle={`${courses?.length ?? 0} paths to explore`} right={<IconButton icon="sliders" label="Filter courses" onPress={() => undefined} />} />
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="search" size={18} color={colors.mutedForeground} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search courses" placeholderTextColor={colors.mutedForeground} style={[styles.searchInput, { color: colors.foreground }]} />
          {search ? <Pressable onPress={() => setSearch('')} accessibilityRole="button" accessibilityLabel="Clear search"><Feather name="x-circle" size={17} color={colors.mutedForeground} /></Pressable> : null}
        </View>
        <View style={styles.filterRow}>
          {['All courses', 'In progress', 'New'].map((filter, index) => (
            <View key={filter} style={[styles.filterPill, { backgroundColor: index === 0 ? colors.navy : colors.secondary }]}>
              <Text style={[styles.filterText, { color: index === 0 ? colors.white : colors.secondaryForeground }]}>{filter}</Text>
            </View>
          ))}
        </View>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : isError ? (
          // A genuine query failure must never look identical to "no results
          // for this search" — surfaced distinctly instead of hidden.
          <EmptyState icon="alert-circle" title="Couldn't load courses" description="Check your connection and try again in a moment." />
        ) : filtered.length ? (
          filtered.map((course) => (
            <CourseListItem
              key={course.courseId}
              course={course}
              onPress={() => router.push({ pathname: '/course/[id]', params: { id: course.courseId } })}
            />
          ))
        ) : courses?.length ? (
          <EmptyState icon="search" title="No courses found" description="Try a different keyword or browse the full library." />
        ) : (
          <EmptyState icon="book-open" title="No courses yet" description="Your administrator hasn't published any courses yet — check back soon." />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16 },
  searchBox: { height: 52, borderWidth: 1, borderRadius: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, gap: 10 },
  searchInput: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 14, paddingVertical: 0 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 2 },
  filterPill: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  filterText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
});
