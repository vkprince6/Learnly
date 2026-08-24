import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CourseCard, EmptyState, TopBar } from '@/components/LearnlyUI';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { getCourseAccent, getPublishedCourses, getPublishedSessions, type Course } from '@/lib/courses';

const FILTERS = ['All courses', 'In progress', 'New'] as const;
type CourseFilter = (typeof FILTERS)[number];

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
  const [activeFilter, setActiveFilter] = useState<CourseFilter>('All courses');
  const { getCompletedCount, getLastSessionId } = useLearnly();
  const { data: courses, isLoading, isError } = useQuery({ queryKey: ['courses'], queryFn: getPublishedCourses });

  // The status pills were previously plain <View>s with "All courses"
  // hardcoded as selected — they looked like a control but could not be tapped
  // and never filtered anything. They now drive real filtering off the same
  // stored progress the rest of the app uses: "In progress" = the student has
  // completed at least one session or has a tracked last session; "New" = no
  // progress recorded yet.
  const filtered = useMemo(() => {
    const hasProgress = (courseId: string) => getCompletedCount(courseId) > 0 || !!getLastSessionId(courseId);
    return (courses ?? [])
      .filter((course) => `${course.title} ${course.category}`.toLowerCase().includes(search.toLowerCase()))
      .filter((course) => {
        if (activeFilter === 'In progress') return hasProgress(course.courseId);
        if (activeFilter === 'New') return !hasProgress(course.courseId);
        return true;
      });
  }, [courses, search, activeFilter, getCompletedCount, getLastSessionId]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 94 }]} showsVerticalScrollIndicator={false}>
        {/* The header previously carried a "Filter courses" slider icon whose
            onPress was `() => undefined`. Filtering is handled by the search box
            and the (now functional) status pills below, so the dead icon is
            removed rather than left as a control that does nothing. */}
        <TopBar title="Course library" subtitle={`${courses?.length ?? 0} ${courses?.length === 1 ? 'path' : 'paths'} to explore`} />
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="search" size={18} color={colors.mutedForeground} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search courses" placeholderTextColor={colors.mutedForeground} style={[styles.searchInput, { color: colors.foreground }]} />
          {search ? <Pressable onPress={() => setSearch('')} accessibilityRole="button" accessibilityLabel="Clear search"><Feather name="x-circle" size={17} color={colors.mutedForeground} /></Pressable> : null}
        </View>
        <View style={styles.filterRow}>
          {FILTERS.map((filter) => {
            const isActive = filter === activeFilter;
            return (
              <Pressable
                key={filter}
                accessibilityRole="button"
                accessibilityLabel={`Show ${filter}`}
                accessibilityState={{ selected: isActive }}
                onPress={() => setActiveFilter(filter)}
                style={({ pressed }) => [styles.filterPill, { backgroundColor: isActive ? colors.navy : colors.secondary, opacity: pressed ? 0.75 : 1 }]}
              >
                <Text style={[styles.filterText, { color: isActive ? colors.white : colors.secondaryForeground }]}>{filter}</Text>
              </Pressable>
            );
          })}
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
          // Distinguishes "your filter/search matched nothing" from "there is no
          // content at all" — the pills can now legitimately produce an empty
          // result (e.g. "In progress" before the student has started anything).
          <EmptyState
            icon="search"
            title="No courses found"
            description={activeFilter === 'All courses'
              ? 'Try a different keyword or browse the full library.'
              : `No courses match “${activeFilter}”. Try another filter or search.`}
          />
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
