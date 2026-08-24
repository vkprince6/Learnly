import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requestPasswordReset } from '@workspace/shared';
import { BrandMark } from '@/components/LearnlyUI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useLearnly } from '@/context/LearnlyContext';
import { auth } from '@/lib/firebase';

// This screen only ever mounts when signed out — app/_layout.tsx's Stack.Protected
// guard keeps it (and the authenticated screens) mutually exclusive, so there's no
// local "already signed in" check needed here.
export default function WelcomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn } = useLearnly();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  // Forgot-password is a separate flow from login — its own status state, so
  // a reset attempt never gets confused with (or clears) a login error.
  const [resetStatus, setResetStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      setErrorMessage('Enter your email and password.');
      return;
    }
    setErrorMessage(null);
    setResetStatus(null);
    setIsSigningIn(true);
    const result = await signIn(email, password);
    setIsSigningIn(false);
    if (!result.ok) setErrorMessage(result.message);
  };

  const handleForgotPassword = async () => {
    if (isSendingReset) return; // prevent duplicate taps while a request is in flight
    setErrorMessage(null);
    setResetStatus(null);
    setIsSendingReset(true);
    const result = await requestPasswordReset(auth, email);
    setIsSendingReset(false);
    setResetStatus(result);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.navy }]}>
      {/* The gradient previously faded navy -> light background, which left the
          lower half of the screen pale while the content sitting there (the
          "Forgot password?" link, the legal line) is styled for a dark surface —
          both were effectively invisible. Login is now a full brand-navy field,
          which is both readable and a direct match for the icon's own navy
          ground. */}
      <LinearGradient colors={[colors.navy, colors.navySoft, colors.navy]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFillObject} />
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top }]}
        bottomOffset={24}
      >
        <View style={styles.topRow}>
          <View style={styles.brandLockup}>
            <BrandMark size={40} />
            <Text style={[styles.brandName, { color: colors.white }]}>learnly</Text>
          </View>
          <View style={[styles.versionPill, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
            <Text style={[styles.versionText, { color: colors.cream }]}>BETA</Text>
          </View>
        </View>
        <View style={styles.welcomeContent}>
          <View style={styles.illustrationWrap}>
            <Image source={require('@/assets/images/icon.png')} style={styles.heroMark} />
            <View style={[styles.orbit, styles.orbitOne, { borderColor: 'rgba(246,105,84,0.34)' }]} />
            <View style={[styles.orbit, styles.orbitTwo, { borderColor: 'rgba(247,224,197,0.24)' }]} />
          </View>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>YOUR NEXT CHAPTER STARTS HERE</Text>
          <Text style={[styles.title, { color: colors.white }]}>Make time for what moves you forward.</Text>
          <Text style={[styles.description, { color: 'rgba(255,255,255,0.7)' }]}>
            Sign in with the email and password your administrator gave you.
          </Text>
        </View>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.form}>
            <View style={[styles.inputWrap, { backgroundColor: colors.white }]}>
              <Feather name="mail" size={16} color={colors.mutedForeground} />
              <TextInput
                accessibilityLabel="Email"
                testID="email-input"
                value={email}
                onChangeText={(text) => { setEmail(text); if (errorMessage) setErrorMessage(null); }}
                placeholder="Email"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                editable={!isSigningIn}
                style={[styles.input, { color: colors.navy }]}
              />
            </View>
            <View style={[styles.inputWrap, { backgroundColor: colors.white }]}>
              <Feather name="lock" size={16} color={colors.mutedForeground} />
              <TextInput
                ref={passwordRef}
                accessibilityLabel="Password"
                testID="password-input"
                value={password}
                onChangeText={(text) => { setPassword(text); if (errorMessage) setErrorMessage(null); }}
                placeholder="Password"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleSignIn}
                editable={!isSigningIn}
                style={[styles.input, { color: colors.navy }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                hitSlop={8}
                onPress={() => setShowPassword((v) => !v)}
              >
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={16} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
              onPress={handleForgotPassword}
              disabled={isSendingReset}
              style={styles.forgotPasswordRow}
            >
              <Text style={[styles.forgotPasswordText, { color: colors.cream }, isSendingReset && { opacity: 0.6 }]}>
                {isSendingReset ? 'Sending reset link…' : 'Forgot password?'}
              </Text>
            </Pressable>
            {errorMessage ? (
              <Text accessibilityLiveRegion="polite" style={[styles.errorText, { color: colors.primary }]}>{errorMessage}</Text>
            ) : null}
            {resetStatus ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.errorText, { color: resetStatus.ok ? colors.cream : colors.primary }]}
              >
                {resetStatus.message}
              </Text>
            ) : null}
          </View>
          {/* The primary CTA is the brand coral with a navy label — the icon's
              own coral-on-navy pairing, and 6.12:1 contrast. It was previously
              a plain white button, which read as unbranded chrome rather than
              the screen's primary action. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            testID="sign-in-button"
            onPress={handleSignIn}
            disabled={isSigningIn}
            style={({ pressed }) => [styles.signInButton, { backgroundColor: colors.primary, opacity: pressed || isSigningIn ? 0.86 : 1 }]}
          >
            {isSigningIn ? <ActivityIndicator color={colors.primaryForeground} /> : null}
            <Text style={[styles.signInButtonText, { color: colors.primaryForeground }]}>{isSigningIn ? 'Signing you in' : 'Sign in'}</Text>
          </Pressable>
          <Text style={[styles.legal, { color: 'rgba(255,255,255,0.45)' }]}>Trouble signing in? Contact your administrator.</Text>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 18 },
  brandLockup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { fontFamily: 'Inter_700Bold', fontSize: 20, letterSpacing: -0.4 },
  versionPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 },
  versionText: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1 },
  welcomeContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 20, paddingTop: 20 },
  illustrationWrap: { width: 208, height: 208, alignItems: 'center', justifyContent: 'center', marginBottom: 36 },
  heroMark: { width: 112, height: 112, borderRadius: 34 },
  orbit: { position: 'absolute', borderWidth: 1, borderRadius: 999 },
  orbitOne: { width: 166, height: 166, transform: [{ rotate: '25deg' }] },
  orbitTwo: { width: 204, height: 126, transform: [{ rotate: '-28deg' }] },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.7, marginBottom: 14 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 37, lineHeight: 42, letterSpacing: -1.2, textAlign: 'center', maxWidth: 350 },
  description: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320, marginTop: 16 },
  footer: { gap: 13 },
  form: { gap: 10 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 16, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 14, height: '100%' },
  errorText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, textAlign: 'center' },
  forgotPasswordRow: { alignSelf: 'flex-end', paddingVertical: 2 },
  forgotPasswordText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  signInButton: { height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  signInButtonText: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  legal: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'center', paddingBottom: 4 },
});
