/**
 * Shown when a screen throws while rendering.
 *
 * Expo Router catches the error at the screen, so headers and the tab bar stay
 * usable: the user can retry or go somewhere else instead of facing a blank app.
 * Each caught error is reported once (Sentry, when configured).
 *
 * Note: error boundaries only catch errors thrown while rendering. Errors in
 * event handlers (onPress) and async code don't reach them; those are caught
 * by Sentry's global handler and React Query's error callbacks instead.
 */
import { router, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { reportError } from '@/monitoring/sentry';

import { AppText, Button } from './kit';

export function ScreenErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const theme = useTheme();

  useEffect(() => {
    reportError(error, { boundary: 'screen' });
  }, [error]);

  return (
    <View
      accessibilityRole="alert"
      style={[styles.container, { backgroundColor: theme.background }]}>
      <AppText style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">
        🩹
      </AppText>
      <AppText variant="heading" style={styles.center}>
        Something went wrong on this screen
      </AppText>
      <AppText muted style={styles.center}>
        The problem has been reported. Try again, or go back to Home.
      </AppText>
      {__DEV__ ? (
        <AppText variant="caption" color={theme.danger} style={styles.center} selectable>
          {error.message}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <Button title="Try again" onPress={() => void retry()} />
        <Button title="Go to Home" variant="secondary" onPress={() => router.replace('/')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  icon: { fontSize: 44, lineHeight: 56 },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: Spacing.two, maxWidth: 400, width: '100%', marginHorizontal: 'auto' },
});
