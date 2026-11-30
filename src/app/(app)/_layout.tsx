/**
 * Signed-in area. Everything under (app) is behind the guard in the root layout.
 */
import { router, Stack, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useMe } from '@/api/hooks';
import { AppLockProvider } from '@/auth/app-lock';
import { consumePendingLink } from '@/auth/pending-link';
import { identify, track } from '@/monitoring/analytics';
import { setMonitoringUser } from '@/monitoring/sentry';
import { ScreenErrorBoundary } from '@/components/error-boundary';
import { OfflineBanner } from '@/components/offline-banner';
import { useTheme } from '@/hooks/use-theme';
import { useNotificationLinks } from '@/notifications';
import { UpdateBanner } from '@/updates/update-banner';

// Every screen in the signed-in area gets this boundary; navigation chrome stays mounted.
// (unstable_: the API name may change in a future Expo Router release.)
export const unstable_settings = {
  screenErrorBoundary: ScreenErrorBoundary,
};

export default function AppLayout() {
  const theme = useTheme();

  // Tapping a notification opens the screen named in its data.url.
  useNotificationLinks();

  // If a deep link arrived before sign-in, open it now.
  useEffect(() => {
    const path = consumePendingLink();
    if (!path) return;
    track('deep_link_opened', { path, source: 'link' });
    router.push(path as Href);
  }, []);

  // Tie analytics and error reports to the account id (never name or email).
  const ownerId = useMe().data?.id ?? null;
  useEffect(() => {
    identify(ownerId);
    setMonitoringUser(ownerId);
  }, [ownerId]);

  return (
    <AppLockProvider>
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: 'minimal',
            headerTintColor: theme.primary,
            headerTitleStyle: { color: theme.text },
            headerStyle: { backgroundColor: theme.background },
            contentStyle: { backgroundColor: theme.background },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="pet/[id]" options={{ title: 'Pet' }} />
          <Stack.Screen name="appointment/[id]" options={{ title: 'Appointment' }} />
          <Stack.Screen name="book" options={{ title: 'Book appointment', presentation: 'modal' }} />
          <Stack.Screen name="pet/new" options={{ title: 'Add a pet', presentation: 'modal' }} />
          <Stack.Screen name="check-in" options={{ title: 'Check in', presentation: 'modal' }} />
          <Stack.Screen name="clinic-codes" options={{ title: 'Reception QR codes' }} />
          <Stack.Screen
            name="reschedule/[id]"
            options={{ title: 'Reschedule', presentation: 'modal' }}
          />
        </Stack>
        <UpdateBanner />
        <OfflineBanner />
      </View>
    </AppLockProvider>
  );
}
