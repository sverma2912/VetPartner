/**
 * Demo helper: the QR code each clinic would print at reception.
 *
 * Scan one with a phone camera (with a development build installed) to open the
 * app's check-in screen. On the web, the code holds a web URL instead, so the
 * same flow can be tried in a browser.
 */
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useClinics } from '@/api/hooks';
import { AppText, Button, Card, LoadingView, MessageView, Screen } from '@/components/kit';
import { QrCode } from '@/components/qr-code';
import { Spacing } from '@/constants/theme';

/** pawportal://check-in?clinic=… in an app build; http(s)://…/check-in?clinic=… on the web. */
export function checkInLink(clinicId: string): string {
  return Linking.createURL('/check-in', { queryParams: { clinic: clinicId } });
}

export default function ClinicCodesScreen() {
  const clinics = useClinics();

  if (clinics.isPending) return <LoadingView />;
  if (clinics.isError) return <MessageView title="We couldn't load clinics" />;

  return (
    <Screen edges={['bottom']}>
      <AppText muted>
        Each clinic prints its code at reception. Scanning it with your phone’s camera opens
        PawPortal and checks in your booking there.
      </AppText>
      {clinics.data.map((clinic) => {
        const link = checkInLink(clinic.id);
        return (
          <Card key={clinic.id} style={styles.card}>
            <AppText variant="heading" accessibilityRole="header">
              {clinic.name}
            </AppText>
            <QrCode value={link} label={`Check-in QR code for ${clinic.name}`} />
            <AppText variant="caption" muted selectable style={styles.center}>
              {link}
            </AppText>
            <View style={styles.button}>
              <Button
                title="Open as if scanned"
                variant="secondary"
                onPress={() => router.push({ pathname: '/check-in', params: { clinic: clinic.id } })}
              />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'stretch', gap: Spacing.three },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
