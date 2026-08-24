import { Feather } from '@expo/vector-icons';
import { useQueries, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark, ProgressBar, TopBar } from '@/components/LearnlyUI';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { getPublishedCourses, getPublishedSessions } from '@/lib/courses';

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, getCompletedCount, getCourseProgress, signOut } = useLearnly();
  const { data: courses = [] } = useQuery({ queryKey: ['courses'], queryFn: getPublishedCourses });
  // Shares its query keys (['sessions', courseId]) with Home/Courses/Course-detail —
  // React Query serves these from cache instead of refetching wherever already loaded.
  const sessionQueries = useQueries({
    queries: courses.map((course) => ({
      queryKey: ['sessions', course.courseId],
      queryFn: () => getPublishedSessions(course.courseId),
    })),
  });
  const sessionCounts = courses.map((_, index) => sessionQueries[index]?.data?.length ?? 0);
  const completed = courses.reduce((sum, course) => sum + getCompletedCount(course.courseId), 0);
  const total = sessionCounts.reduce((sum, count) => sum + count, 0);
  const overallProgress = total ? Math.round((completed / total) * 100) : 0;

  // Up to two initials from the student's real name ("Avery Morgan" -> "AM",
  // "Priya" -> "P"), falling back to the email's first letter and finally to a
  // neutral placeholder so this can never render empty.
  const initials =
    (user?.name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || (user?.email?.[0]?.toUpperCase() ?? '?');

  const handleSignOut = () => {
    // react-native-web's Alert.alert() is a no-op stub — it never shows anything on
    // web, so the confirmation (and therefore sign-out) silently did nothing there.
    // Native iOS/Android keep using the real Alert, unchanged.
    //
    // Note: this only calls signOut() — no explicit navigation. app/_layout.tsx's
    // Stack.Protected guard reacts to `user` becoming null and moves to the login
    // screen on its own. An earlier version called router.replace('/') here, which
    // was ambiguous (app/index.tsx and app/(tabs)/index.tsx both resolve to `/`) and
    // could silently re-land back on the tabs' own home screen instead of logging out.
    if (Platform.OS === 'web') {
      if (window.confirm('Sign out of Learnly?\n\nYour saved progress will stay on this device.')) {
        void signOut();
      }
      return;
    }
    Alert.alert('Sign out of Learnly?', 'Your saved progress will stay on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { void signOut(); } },
    ]);
  };

  // Fix (Phase 3, mobile stabilization) — was previously onPress={() => undefined}
  // (a visible but inert button). No help-desk/ticketing feature exists anywhere
  // in this app, so this is real static content, not invented functionality —
  // mirrors LoginPage's own existing "Trouble signing in? Contact your
  // administrator." messaging, and reuses the exact same web/native Alert split
  // already established just above for sign-out.
  const handleHelp = () => {
    const message = 'Need help with Learnly? Your administrator manages your account — contact them for help with courses, login issues, or password resets.';
    if (Platform.OS === 'web') {
      window.alert(message);
      return;
    }
    Alert.alert('Help center', message);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 94 }]} showsVerticalScrollIndicator={false}>
        {/* "More profile options" (onPress: () => undefined) removed — every
            real profile action already has its own row below (change password,
            help, sign out), so the overflow control had nothing to contain. */}
        <TopBar title="Your profile" />
        <View style={[styles.profileCard, { backgroundColor: colors.navy }]}>
          {/* Was a hardcoded "MC" — every student saw the same two letters
              regardless of who was signed in. Now derived from the real profile
              name, with a safe fallback if a name is somehow missing. */}
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}><Text style={[styles.avatarText, { color: colors.primaryForeground }]}>{initials}</Text></View>
          <View style={styles.profileIdentity}>
            <Text style={[styles.profileName, { color: colors.white }]}>{user?.name}</Text>
            <Text style={[styles.profileEmail, { color: 'rgba(255,255,255,0.58)' }]}>{user?.email}</Text>
          </View>
          <BrandMark size={46} />
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}><Text style={[styles.statNumber, { color: colors.foreground }]}>{completed}</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>sessions done</Text></View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}><Text style={[styles.statNumber, { color: colors.foreground }]}>{courses.length}</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>courses</Text></View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}><Text style={[styles.statNumber, { color: colors.foreground }]}>{overallProgress}%</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>overall</Text></View>
        </View>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Learning progress</Text>
        <View style={styles.progressList}>
          {courses.map((course, index) => {
            const courseSessionCount = sessionCounts[index];
            const courseProgress = getCourseProgress(course.courseId, courseSessionCount);
            return (
              <View key={course.courseId} style={[styles.progressItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.progressItemTop}><Text style={[styles.progressCourse, { color: colors.foreground }]}>{course.title}</Text><Text style={[styles.progressValue, { color: colors.primaryStrong }]}>{courseProgress}%</Text></View>
                <ProgressBar progress={courseProgress} />
                <Text style={[styles.progressDetail, { color: colors.mutedForeground }]}>{getCompletedCount(course.courseId)} of {courseSessionCount} sessions completed</Text>
              </View>
            );
          })}
        </View>
        {/* Fix (Phase 3, mobile stabilization) — "Saved resources" removed: no
            bookmark/save feature exists anywhere in this app's data model
            (Firestore or AsyncStorage), and inventing one here wasn't the ask.
            The remaining two rows now do something real: "Change password"
            (renamed from the vaguer "Preferences" — there are no other
            app-level settings to house behind that label) opens the existing,
            already-working change-password flow voluntarily; "Help center"
            shows real contact guidance. Neither is a placeholder anymore. */}
        <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {[
            { icon: 'lock' as const, label: 'Change password', onPress: () => router.push('/change-password') },
            { icon: 'help-circle' as const, label: 'Help center', onPress: handleHelp },
          ].map((item) => (
            <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} onPress={item.onPress} style={styles.settingRow}>
              <View style={[styles.settingIcon, { backgroundColor: colors.secondary }]}><Feather name={item.icon} size={16} color={colors.secondaryForeground} /></View>
              <Text style={[styles.settingText, { color: colors.foreground }]}>{item.label}</Text>
              <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={handleSignOut} style={({ pressed }) => [styles.signOut, { borderColor: colors.border, opacity: pressed ? 0.65 : 1 }]}>
          <Feather name="log-out" size={17} color={colors.destructive} />
          <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 18 },
  profileCard: { borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', minHeight: 104 },
  avatar: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  profileIdentity: { flex: 1, marginLeft: 14 },
  profileName: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  profileEmail: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 5 },
  statsRow: { flexDirection: 'row', gap: 9 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 17, padding: 13 },
  statNumber: { fontFamily: 'Inter_700Bold', fontSize: 22, letterSpacing: -0.5 },
  statLabel: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 5 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.4, marginTop: 5 },
  progressList: { gap: 10 },
  progressItem: { borderWidth: 1, borderRadius: 18, padding: 15 },
  progressItemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  progressCourse: { fontFamily: 'Inter_600SemiBold', fontSize: 13, flex: 1 },
  progressValue: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  progressDetail: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 9 },
  settingsCard: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 15 },
  settingRow: { flexDirection: 'row', alignItems: 'center', height: 58, gap: 12, borderBottomWidth: 1, borderBottomColor: 'transparent' },
  settingIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  settingText: { fontFamily: 'Inter_500Medium', fontSize: 13, flex: 1 },
  signOut: { borderWidth: 1, borderRadius: 16, height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  signOutText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
});
