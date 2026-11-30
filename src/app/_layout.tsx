/**
 * Root layout: app-wide providers and the signed-in / signed-out split.
 */
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import {
  persistOptions,
  queryClient,
  resumeAndRefresh,
  setupOnlineAndFocusManagers,
} from '@/api/query-client';
import { AuthProvider, useAuth } from '@/auth/auth-context';
import { initSentry, withSentry } from '@/monitoring/sentry';
import { useScreenTracking } from '@/monitoring/use-screen-tracking';
import { configureNotifications } from '@/notifications';

// Start error reporting before anything else can fail.
initSentry();
SplashScreen.preventAutoHideAsync();
configureNotifications();

function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => setupOnlineAndFocusManagers(), []);
  useScreenTracking();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Restores the cache from AsyncStorage, then replays any queued offline changes. */}
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
        onSuccess={() => void resumeAndRefresh()}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </PersistQueryClientProvider>
    </ThemeProvider>
  );
}

export default withSentry(RootLayout);

// Last line of defence for anything outside the signed-in screens (sign-in, providers).
export { ScreenErrorBoundary as ErrorBoundary } from '@/components/error-boundary';

function RootNavigator() {
  const { status } = useAuth();
  const loading = status === 'loading';
  const signedIn = status === 'signedIn';

  // Keep the splash screen up until we know whether there is a saved session.
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* A guarded screen cannot be reached, even by a deep link, while its guard is false. */}
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Screen name="auth/callback" />
    </Stack>
  );
}
