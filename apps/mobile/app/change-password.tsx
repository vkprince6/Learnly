import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark, TopBar } from '@/components/LearnlyUI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';

const MIN_PASSWORD_LENGTH = 6;

// This screen mounts in two cases (see app/_layout.tsx's two Stack.Protected
// registrations): FORCED, when a signed-in user's mustChangePassword is still
// true — Stack.Protected itself automatically navigates to the tabs the moment
// changePassword() clears the flag, no local redirect needed for that case —
// and VOLUNTARY (Fix, Phase 3), reached from Profile's "Change password" row
// when mustChangePassword is already false. In the voluntary case the flag
// never changes (already false, stays false), so Stack.Protected's own
// auto-redirect never fires; router.back() below handles that case explicitly.
export default function ChangePasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { changePassword } = useLearnly();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const confirmRef = useRef<TextInput>(null);

  const handleSubmit = async () => {
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    setErrorMessage(null);
    setIsSaving(true);
    const result = await changePassword(newPassword);
    setIsSaving(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    // Navigation after a successful change is explicit for BOTH cases, because
    // this screen is now registered under a single `guard={!!user}` (see
    // app/_layout.tsx). That guard stays true after mustChangePassword flips to
    // false, so Stack.Protected no longer auto-navigates away on its own the
    // way it did when the screen was guarded on mustChangePassword itself —
    // verified live: without this, a student completing the FORCED change was
    // left stranded on the form.
    //
    //   • VOLUNTARY (opened from Profile): there is history to pop, so return
    //     to exactly where the student came from.
    //   • FORCED (came straight from login, nothing to pop): replace into the
    //     tab navigator explicitly. `/(tabs)` is used rather than `/` because
    //     app/index.tsx (login) and app/(tabs)/index.tsx (home) both resolve to
    //     `/`, which is precisely the ambiguity the guarded architecture exists
    //     to avoid.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}
        bottomOffset={24}
      >
        <TopBar title="Set a new password" subtitle="You need to change your temporary password before continuing." />
        <View style={styles.brandRow}>
          <BrandMark size={46} />
        </View>
        <View style={styles.form}>
          <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="lock" size={16} color={colors.mutedForeground} />
            <TextInput
              accessibilityLabel="New password"
              testID="new-password-input"
              value={newPassword}
              onChangeText={(text) => { setNewPassword(text); if (errorMessage) setErrorMessage(null); }}
              placeholder="New password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
              editable={!isSaving}
              style={[styles.input, { color: colors.foreground }]}
            />
          </View>
          <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="lock" size={16} color={colors.mutedForeground} />
            <TextInput
              ref={confirmRef}
              accessibilityLabel="Confirm new password"
              testID="confirm-password-input"
              value={confirmPassword}
              onChangeText={(text) => { setConfirmPassword(text); if (errorMessage) setErrorMessage(null); }}
              placeholder="Confirm new password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              editable={!isSaving}
              style={[styles.input, { color: colors.foreground }]}
            />
          </View>
          {errorMessage ? (
            <Text accessibilityLiveRegion="polite" style={[styles.errorText, { color: colors.destructive }]}>{errorMessage}</Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save new password"
          testID="save-password-button"
          onPress={handleSubmit}
          disabled={isSaving}
          style={({ pressed }) => [styles.saveButton, { backgroundColor: colors.navy, opacity: pressed || isSaving ? 0.78 : 1 }]}
        >
          {isSaving ? <ActivityIndicator color={colors.white} /> : <Feather name="check" size={18} color={colors.white} />}
          <Text style={[styles.saveButtonText, { color: colors.white }]}>{isSaving ? 'Saving' : 'Save and continue'}</Text>
        </Pressable>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 18 },
  brandRow: { alignItems: 'center', marginTop: 6 },
  form: { gap: 10, marginTop: 8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1 },
  input: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 14, height: '100%' },
  errorText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, textAlign: 'center' },
  saveButton: { height: 56, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 4 },
  saveButtonText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
});
