/**
 * Over-the-air updates (expo-updates + EAS Update).
 *
 * JavaScript and asset changes can ship without a store review:
 *   npx eas-cli@latest update --channel production --message "Fix booking time zone"
 *
 * What this component does:
 *   - checks for an update when the app comes to the foreground, at most every
 *     30 minutes, and downloads it in the background
 *   - when one is downloaded, offers "Restart" instead of restarting by itself
 *     (an automatic reload could throw away a half-filled form)
 *   - if ignored, the update applies on the next cold start anyway
 *
 * Builds only accept updates made for the same native code: app.json sets
 * runtimeVersion to the "fingerprint" policy, a hash of the native project. A JS
 * update can't reach a build whose native modules (like modules/power-mode) differ.
 *
 * In development, Expo Go and the web preview, Updates.isEnabled is false and
 * this renders nothing.
 */
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { AppText, Button, Row } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { reportError } from '@/monitoring/sentry';

export const CHECK_INTERVAL_MS = 30 * 60 * 1000;

/** True when it's been long enough since the last check. Exported for tests. */
export function shouldCheck(lastCheckedAt: number | null, now: number = Date.now()): boolean {
  return lastCheckedAt === null || now - lastCheckedAt >= CHECK_INTERVAL_MS;
}

export function UpdateBanner() {
  if (!Updates.isEnabled) return null;
  return <EnabledUpdateBanner />;
}

function EnabledUpdateBanner() {
  const theme = useTheme();
  const { isUpdatePending } = Updates.useUpdates();
  const lastChecked = useRef<number | null>(null);

  useEffect(() => {
    const check = async () => {
      if (!shouldCheck(lastChecked.current)) return;
      lastChecked.current = Date.now();
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch (error) {
        // No connection or no update server: try again next time.
        reportError(error, { action: 'check_for_update' });
      }
    };
    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => subscription.remove();
  }, []);

  if (!isUpdatePending) return null;

  return (
    <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: theme.primarySoft }]}>
      <Row style={styles.row}>
        <AppText variant="label" style={styles.flex}>
          A new version of PawPortal is ready.
        </AppText>
        <Button title="Restart" onPress={() => void Updates.reloadAsync()} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  row: { gap: Spacing.three },
  flex: { flex: 1 },
});
