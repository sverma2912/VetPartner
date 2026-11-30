import { onlineManager } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { useMe } from '@/api/hooks';
import { useAuth } from '@/auth/auth-context';
import { AppText, Button, Card, confirmAction, Row, Screen, Section } from '@/components/kit';
import { useIsOnline, usePendingChangeCount } from '@/components/offline-banner';
import { Fonts, Spacing } from '@/constants/theme';
import { AppLockSetting } from '@/features/settings/app-lock-setting';
import { usePowerMode } from '@/hooks/use-power-mode';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/monitoring/analytics';
import { isSentryEnabled, triggerTestError } from '@/monitoring/sentry';
import { registerForPushAsync, type PushRegistration } from '@/notifications';
import { registerTokenWithServer } from '@/notifications/server-registration';

export default function ProfileScreen() {
  const theme = useTheme();
  const { session, signOut } = useAuth();
  const me = useMe();
  const online = useIsOnline();
  const pending = usePendingChangeCount();
  const power = usePowerMode();
  const [push, setPush] = useState<PushRegistration | null>(null);
  const [registering, setRegistering] = useState(false);
  const [crash, setCrash] = useState(false);

  // Throwing during render is what an error boundary catches. "Try again"
  // remounts the screen, which resets this state, so the screen recovers.
  if (crash) throw new Error('Simulated crash from Profile → Diagnostics');

  // Example links to try from a terminal, QR code or message (see docs/deep-links.md).
  const exampleLinks = [
    Linking.createURL('/appointment/appt-1'),
    Linking.createURL('/pet/pet-2'),
    Linking.createURL('/book', { queryParams: { petId: 'pet-1' } }),
  ];

  return (
    <Screen>
      <Section title="Account">
        <Card>
          <AppText variant="heading">{me.data?.name ?? '—'}</AppText>
          <AppText muted>{me.data?.email ?? ''}</AppText>
          <AppText variant="caption" muted>
            {session?.kind === 'oidc' ? 'Signed in with your clinic account' : 'Demo session'}
          </AppText>
        </Card>
      </Section>

      <Section title="Notifications">
        <Card>
          <AppText muted>
            Get a notification when an appointment is booked or moved, even when the app is
            closed.
          </AppText>
          <Button
            title="Turn on notifications"
            variant="secondary"
            loading={registering}
            onPress={async () => {
              setRegistering(true);
              let result = await registerForPushAsync();
              if (result.ok) {
                try {
                  await registerTokenWithServer(result.token);
                } catch {
                  result = { ok: false, reason: 'This device couldn’t be registered with PawPortal. Try again.' };
                }
              }
              track('push_registered', { ok: result.ok });
              setPush(result);
              setRegistering(false);
            }}
          />
          {push ? (
            <AppText
              variant="caption"
              selectable
              accessibilityRole={push.ok ? undefined : 'alert'}
              color={push.ok ? theme.text : theme.danger}>
              {push.ok ? 'Notifications are on for this device.' : push.reason}
            </AppText>
          ) : null}
        </Card>
      </Section>

      <Section title="Privacy">
        <AppLockSetting />
      </Section>

      <Section title="Offline demo">
        <Card>
          <Row style={styles.between}>
            <View style={styles.flex}>
              <AppText variant="label">Simulate offline</AppText>
              <AppText variant="caption" muted>
                Tells the data layer there is no connection. Cancel or book something, then switch
                back to watch it sync.
              </AppText>
            </View>
            <Switch
              accessibilityLabel="Simulate offline"
              value={!online}
              onValueChange={(offline) => onlineManager.setOnline(!offline)}
              trackColor={{ true: theme.primary }}
            />
          </Row>
          <AppText variant="caption" muted>
            {pending === 0 ? 'No changes waiting to sync.' : `${pending} waiting to sync.`}
          </AppText>
        </Card>
      </Section>

      <Section title="Deep links to try">
        <Card>
          {exampleLinks.map((link) => (
            <AppText key={link} variant="caption" selectable style={{ fontFamily: Fonts?.mono }}>
              {link}
            </AppText>
          ))}
          {Platform.OS === 'web' ? (
            <AppText variant="caption" muted>
              On web these are ordinary URLs: paste one in the address bar.
            </AppText>
          ) : null}
        </Card>
      </Section>

      <Section title="Diagnostics">
        <Card>
          <Row style={styles.between}>
            <AppText variant="label">Power saving</AppText>
            <AppText>{power.available ? (power.lowPowerMode ? 'On' : 'Off') : 'Unknown'}</AppText>
          </Row>
          <AppText variant="caption" muted>
            {power.available
              ? 'From the PowerMode native module. While it is on, the app refreshes data less often to save battery.'
              : 'The PowerMode native module needs a development build; it isn’t in Expo Go or the web preview.'}
          </AppText>
        </Card>
        <Card>
          <AppText muted>
            {isSentryEnabled
              ? 'Crash reporting is on. Send a test error and it should appear in Sentry within a minute.'
              : 'Crash reporting is off. Set EXPO_PUBLIC_SENTRY_DSN in .env to turn it on.'}
          </AppText>
          {isSentryEnabled ? (
            <Button title="Send a test error" variant="secondary" onPress={triggerTestError} />
          ) : null}
          <Button
            title="Reception QR codes (check-in demo)"
            variant="secondary"
            onPress={() => router.push('/clinic-codes')}
          />
          <Button
            testID="simulate-crash"
            title="Simulate a screen crash"
            variant="secondary"
            onPress={() => setCrash(true)}
          />
        </Card>
      </Section>

      <Button
        testID="sign-out"
        title="Sign out"
        variant="danger"
        onPress={() =>
          confirmAction({
            title: 'Sign out?',
            message: 'Saved data on this device will be removed.',
            confirmLabel: 'Sign out',
            onConfirm: () => void signOut(),
          })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between', gap: Spacing.three },
  flex: { flex: 1 },
});
