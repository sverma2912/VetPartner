/**
 * Opened by scanning a clinic's reception QR code: pawportal://check-in?clinic=<id>.
 *
 * The link only names the clinic. Which booking to check in is worked out here,
 * from the owner's own appointments (src/lib/check-in.ts), so a code printed at
 * reception works for everyone and reveals nothing about anyone's bookings.
 * Signed out? The link is remembered and opened after sign-in (pending-link.ts).
 */
import { onlineManager } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAppointments, useCheckIn, useClinics } from '@/api/hooks';
import { AppText, Button, Card, LoadingView, MessageView, Screen } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { checkInOpensAt, findCheckIn } from '@/lib/check-in';
import { formatDateTime, reasonLabel, speciesEmoji } from '@/lib/format';
import { track } from '@/monitoring/analytics';

export default function CheckInScreen() {
  const theme = useTheme();
  const { clinic: clinicId } = useLocalSearchParams<{ clinic?: string }>();
  const appointments = useAppointments();
  const clinics = useClinics();
  const checkIn = useCheckIn();

  if (appointments.isPending || clinics.isPending) return <LoadingView label="Finding your booking…" />;
  if (appointments.isError || clinics.isError) {
    return (
      <MessageView
        title="We couldn't load your bookings"
        body="Let reception know you've arrived."
        actionTitle="Try again"
        onAction={() => void appointments.refetch()}
      />
    );
  }

  // Link parameters are untrusted: only a clinic we know is accepted.
  const clinic = clinics.data.find((c) => c.id === clinicId);
  if (!clinic) {
    return <MessageView title="This isn’t a PawPortal clinic code" body="Ask reception for help checking in." />;
  }

  const match = findCheckIn(appointments.data, clinic.id);
  const when = (iso: string) => formatDateTime(iso, clinic.timeZone);

  const submit = (id: string) => {
    if (!onlineManager.isOnline()) return;
    track('checked_in', {});
    checkIn.mutate(id);
  };

  return (
    <Screen edges={['bottom']}>
      <View style={styles.header}>
        <AppText variant="caption" muted>
          Checking in at
        </AppText>
        <AppText variant="title" accessibilityRole="header">
          {clinic.name}
        </AppText>
      </View>

      {match.kind === 'ready' ? (
        <Card>
          <AppText variant="heading">
            {speciesEmoji(match.appointment.pet.species)} {match.appointment.pet.name} ·{' '}
            {reasonLabel(match.appointment.reason)}
          </AppText>
          <AppText muted>{when(match.appointment.startsAt)}</AppText>
          {!onlineManager.isOnline() ? (
            <AppText color={theme.danger} accessibilityRole="alert">
              You’re offline. Let reception know you’ve arrived.
            </AppText>
          ) : null}
          {checkIn.isError ? (
            <AppText color={theme.danger} accessibilityRole="alert">
              That didn’t work. Let reception know you’ve arrived.
            </AppText>
          ) : null}
          <Button
            testID="confirm-check-in"
            title="I’m here"
            loading={checkIn.isPending}
            disabled={!onlineManager.isOnline()}
            onPress={() => submit(match.appointment.id)}
          />
        </Card>
      ) : null}

      {match.kind === 'alreadyCheckedIn' ? (
        <Card>
          <AppText variant="heading" accessibilityRole="alert">
            ✅ You’re checked in
          </AppText>
          <AppText>
            {match.appointment.pet.name} · {when(match.appointment.startsAt)}
          </AppText>
          <AppText muted>Take a seat. The team knows you’re here.</AppText>
        </Card>
      ) : null}

      {match.kind === 'tooEarly' ? (
        <MessageView
          title="You’re early"
          body={`Check-in for ${match.appointment.pet.name} opens at ${when(checkInOpensAt(match.appointment.startsAt))}, an hour before the appointment.`}
        />
      ) : null}

      {match.kind === 'none' ? (
        <MessageView
          title={`No booking at ${clinic.name} right now`}
          body="Check-in opens an hour before an appointment. Seeing us without one? Talk to reception."
          actionTitle="Book an appointment"
          onAction={() => router.replace({ pathname: '/book', params: { clinicId: clinic.id } })}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.half },
});
