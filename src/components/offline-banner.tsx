/**
 * Shows when the device is offline and how many changes are waiting to sync.
 * Both values come straight from React Query: onlineManager and the mutation cache.
 */
import { onlineManager, useMutationState } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './kit';

export function useIsOnline() {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
    () => true,
  );
}

export function usePendingChangeCount() {
  return useMutationState({ filters: { status: 'pending' } }).length;
}

export function OfflineBanner() {
  const theme = useTheme();
  const online = useIsOnline();
  const pending = usePendingChangeCount();

  if (online && pending === 0) return null;

  const changes = pending === 1 ? '1 change' : `${pending} changes`;
  const message = online
    ? `Syncing ${changes}…`
    : pending > 0
      ? `You're offline. ${changes} will sync when you reconnect.`
      : "You're offline. Showing saved data.";

  return (
    <View
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: online ? theme.primarySoft : theme.warningSoft }]}>
      <AppText variant="label" style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  text: { textAlign: 'center' },
});
