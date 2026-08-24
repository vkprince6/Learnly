import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { LearnlyProvider, useLearnly } from '@/context/LearnlyContext';
import { useColors } from '@/hooks/useColors';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

// app/index.tsx (login) and app/(tabs)/index.tsx (home) both resolve to the `/`
// URL — a bare `router.replace('/')` from inside the tabs is ambiguous and can
// re-land on the tabs' own home screen instead of escaping to login. Stack.Protected
// removes the ambiguity structurally: only one of these screens is ever a valid
// destination for a given auth state, so ordinary navigation (and Expo Router's own
// auto-redirect when a guard flips) always resolves to the right one.
function RootLayoutNav() {
  const { user, isHydrated } = useLearnly();
  const colors = useColors();

  if (!isHydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy }}>
        <ActivityIndicator color={colors.white} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, headerBackTitle: 'Back' }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={!!user && !user.mustChangePassword}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="course/[id]" />
        <Stack.Screen name="session/[id]" />
      </Stack.Protected>
      {/* change-password is registered exactly ONCE, for any authenticated user
          — registering the same route name in two mutually-exclusive
          Stack.Protected groups silently broke navigation to it (expo-router
          resolves a route name to a single registration, so the guarded-off one
          won and router.push('/change-password') became a no-op).

          Both flows still behave correctly with one registration:
          • FORCED (mustChangePassword true): the (tabs) group above is guarded
            off, leaving this as the only reachable authenticated screen — the
            student cannot escape into the app, exactly as before.
          • VOLUNTARY (mustChangePassword false): tabs and this screen are both
            reachable, so Profile → Change password works. Declared after the
            tabs group so `/` still resolves to the tab navigator on login. */}
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="change-password" />
      </Stack.Protected>
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <LearnlyProvider>
                <RootLayoutNav />
              </LearnlyProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
