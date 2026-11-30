/**
 * Signed-in area. Everything under (app) is behind the guard in the root layout.
 */
import { router, Stack, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { consumePendingLink } from '@/auth/pending-link';
import { OfflineBanner } from '@/components/offline-banner';
import { useTheme } from '@/hooks/use-theme';
import { useNotificationLinks } from '@/notifications';

export default function AppLayout() {
  const theme = useTheme();

  // Tapping a notification opens the screen named in its data.url.
  useNotificationLinks();

  // If a deep link arrived before sign-in, open it now.
  useEffect(() => {
    const path = consumePendingLink();
    if (path) router.push(path as Href);
  }, []);

  return (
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
      </Stack>
      <OfflineBanner />
    </View>
  );
}
