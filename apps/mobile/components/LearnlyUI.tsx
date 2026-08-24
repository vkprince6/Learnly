import { Feather } from '@expo/vector-icons';
import React, { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

// A display-only view model for CourseCard — deliberately not the real Firestore
// Course type. Screens build this from whatever their data source is (Firestore
// Course + a fetched session count + a derived accent tone), which keeps this shared
// component decoupled from where the data actually comes from.
type CourseCardModel = {
  id: string;
  title: string;
  category: string;
  instructor: string;
  image: ImageSourcePropType;
  totalSessions: number;
  accent: 'coral' | 'sage';
};

export function BrandMark({ size = 42 }: { size?: number }) {
  const colors = useColors();
  return (
    <View style={[styles.brandMark, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: colors.navy }]}>
      <View style={[styles.brandMarkBook, { width: size * 0.44, height: size * 0.32, borderColor: colors.primary }]} />
      <View style={[styles.brandMarkPlay, { borderLeftColor: colors.primary, borderTopWidth: size * 0.1, borderBottomWidth: size * 0.1, borderLeftWidth: size * 0.14 }]} />
    </View>
  );
}

export function TopBar({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.topBar}>
      <View style={styles.topBarCopy}>
        <Text style={[styles.topBarTitle, { color: colors.foreground }]}>{title}</Text>
        {subtitle ? <Text style={[styles.topBarSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  filled = false,
}: {
  icon: keyof typeof Feather.glyphMap;
  onPress: () => void;
  label: string;
  filled?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: filled ? colors.navy : colors.card,
          borderColor: filled ? colors.navy : colors.border,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <Feather name={icon} size={18} color={filled ? colors.white : colors.foreground} />
    </Pressable>
  );
}

export function ProgressBar({
  progress,
  height = 7,
  onDark = false,
}: {
  progress: number;
  height?: number;
  /** Set on navy/dark surfaces. The default light track is nearly white, so on
   * a navy card an empty bar read as a FULL one — 0% looked like 100%. On dark
   * the track becomes a translucent white instead, so the coral fill is what
   * reads as progress. */
  onDark?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.progressTrack, { height, backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : colors.muted }]}>
      {/* On light surfaces this is primaryStrong, not the lighter icon coral:
          measured, the icon coral reaches only 2.55:1 against the light track —
          below the 3:1 WCAG 1.4.11 floor for a UI component conveying state.
          The deeper coral is 4.28:1 and stays in the brand family. On dark the
          brand coral itself already separates cleanly from the track. */}
      <View style={[styles.progressFill, { width: `${Math.min(progress, 100)}%`, backgroundColor: onDark ? colors.primary : colors.primaryStrong }]} />
    </View>
  );
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'coral' | 'sage' }) {
  const colors = useColors();
  const background = tone === 'coral' ? colors.coralSoft : tone === 'sage' ? colors.accent : colors.secondary;
  // Coral-tone chips carry NAVY text, not coral-on-coral (which measured
  // 2.45:1). Navy on the soft coral is 15:1 and reproduces the icon's own
  // coral/navy pairing. Pill labels are small bold caps, so the 4.5:1 normal
  // text threshold applies, not the 3:1 large-text one.
  const foreground = tone === 'coral' ? colors.accentForeground : tone === 'sage' ? colors.accentForeground : colors.secondaryForeground;
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[styles.pillText, { color: foreground }]}>{label}</Text>
    </View>
  );
}

export function CourseArtwork({
  image,
  height = 160,
  children,
}: {
  image: ImageSourcePropType;
  height?: number;
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[styles.artwork, { height, backgroundColor: colors.navy }]}>
      <Image source={image} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
      <View style={styles.artworkOverlay} />
      {children}
    </View>
  );
}

export function CourseCard({ course, onPress }: { course: CourseCardModel; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${course.title}`}
      testID={`course-card-${course.id}`}
      onPress={onPress}
      style={({ pressed }) => [styles.courseCard, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.88 : 1 }]}
    >
      <CourseArtwork image={course.image} height={152}>
        <View style={styles.artworkTop}>
          <Pill label={course.category} tone={course.accent} />
          <View style={[styles.playBadge, { backgroundColor: colors.white }]}>
            <Feather name="play" size={15} color={colors.navy} />
          </View>
        </View>
      </CourseArtwork>
      <View style={styles.courseCardBody}>
        <Text style={[styles.courseTitle, { color: colors.foreground }]} numberOfLines={2}>{course.title}</Text>
        <Text style={[styles.courseMeta, { color: colors.mutedForeground }]}>{course.totalSessions} sessions · {course.instructor}</Text>
        <View style={styles.courseProgressRow}>
          <ProgressBar progress={0} />
          <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>Start course</Text>
        </View>
      </View>
    </Pressable>
  );
}

export function EmptyState({ icon, title, description }: { icon: keyof typeof Feather.glyphMap; title: string; description: string }) {
  const colors = useColors();
  return (
    <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
        <Feather name={icon} size={20} color={colors.secondaryForeground} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.emptyDescription, { color: colors.mutedForeground }]}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brandMark: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brandMarkBook: { borderWidth: 2, borderRadius: 3, transform: [{ rotate: '-7deg' }], position: 'absolute', left: '24%', top: '34%' },
  brandMarkPlay: { width: 0, height: 0, borderTopColor: 'transparent', borderBottomColor: 'transparent', position: 'absolute', left: '47%', top: '40%' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54 },
  topBarCopy: { flex: 1 },
  topBarTitle: { fontFamily: 'Inter_700Bold', fontSize: 27, letterSpacing: -0.7 },
  topBarSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, marginTop: 4 },
  iconButton: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { flex: 1, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 8 },
  pill: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  pillText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 0.2 },
  artwork: { borderRadius: 18, overflow: 'hidden', justifyContent: 'flex-start' },
  artworkOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(1,19,58,0.30)' },
  artworkTop: { position: 'relative', zIndex: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  playBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  courseCard: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  courseCardBody: { padding: 16 },
  courseTitle: { fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 23, letterSpacing: -0.3 },
  courseMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 6 },
  courseProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  progressLabel: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  emptyState: { borderWidth: 1, borderRadius: 20, padding: 24, alignItems: 'center' },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  emptyDescription: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6, maxWidth: 260 },
});