import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { getLockSupport, LOCK_AFTER_MS, useAppLock, type LockSupport } from '@/auth/app-lock';
import { AppText, Card, Row } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const UNAVAILABLE: Record<Exclude<LockSupport, 'ready'>, string> = {
  unsupported: 'Not available in the web preview.',
  noHardware: 'This device has no Face ID, Touch ID or fingerprint sensor.',
  notEnrolled: 'Set up Face ID, Touch ID or a fingerprint in your device settings first.',
};

export function AppLockSetting() {
  const theme = useTheme();
  const { enabled, enable, disable } = useAppLock();
  const [support, setSupport] = useState<LockSupport | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void getLockSupport().then(setSupport);
  }, []);

  const available = support === 'ready';
  const minutes = Math.round(LOCK_AFTER_MS / 60_000);

  return (
    <Card>
      <Row style={styles.between}>
        <View style={styles.flex}>
          <AppText variant="label">Lock with Face ID or fingerprint</AppText>
          <AppText variant="caption" muted>
            {support && !available
              ? UNAVAILABLE[support]
              : `Asks when you open PawPortal, or come back after ${minutes} minute${minutes === 1 ? '' : 's'} away.`}
          </AppText>
        </View>
        <Switch
          accessibilityLabel="Lock with Face ID or fingerprint"
          disabled={!available}
          value={enabled}
          trackColor={{ true: theme.primary }}
          onValueChange={async (on) => {
            setMessage(null);
            if (!on) {
              await disable();
              return;
            }
            if (!(await enable())) setMessage('The app lock wasn’t turned on.');
          }}
        />
      </Row>
      {message ? (
        <AppText variant="caption" color={theme.danger} accessibilityRole="alert">
          {message}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between', gap: Spacing.three },
  flex: { flex: 1 },
});
