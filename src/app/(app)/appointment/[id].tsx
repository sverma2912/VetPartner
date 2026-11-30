import { onlineManager } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { useAppointment, useCancelAppointment } from '@/api/hooks';
import { StatusBadge } from '@/components/appointment-card';
import {
  AppText,
  Button,
  Card,
  confirmAction,
  LoadingView,
  MessageView,
  Row,
  Screen,
} from '@/components/kit';
import { useTheme } from '@/hooks/use-theme';
import { isCheckInOpen } from '@/lib/check-in';
import { canChange, formatDateTime, reasonLabel, speciesEmoji } from '@/lib/format';
import { track } from '@/monitoring/analytics';
import { scheduleAppointmentReminder } from '@/notifications';

export default function AppointmentScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: appointment, isPending, isError, refetch, isRefetching, fetchStatus } = useAppointment(id);
  const cancel = useCancelAppointment();
  const [reminderNote, setReminderNote] = useState<string | null>(null);

  if (isPending) {
    return fetchStatus === 'paused' ? (
      <MessageView title="You're offline" body="This appointment hasn't been saved on this device yet." />
    ) : (
      <LoadingView />
    );
  }
  if (isError) {
    return (
      <MessageView title="We couldn't load this appointment" actionTitle="Try again" onAction={() => void refetch()} />
    );
  }
  if (!appointment) {
    return <MessageView title="Appointment not found" body="This link may be out of date." />;
  }

  const canCancel = canChange(appointment);

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <Row style={styles.between}>
        <AppText variant="title" accessibilityRole="header" style={styles.flex}>
          {speciesEmoji(appointment.pet.species)} {appointment.pet.name}
        </AppText>
        <StatusBadge appointment={appointment} />
      </Row>

      <Card>
        <AppText variant="heading">{reasonLabel(appointment.reason)}</AppText>
        <AppText>{formatDateTime(appointment.startsAt, appointment.clinic.timeZone)}</AppText>
        {appointment.notes ? <AppText muted>{appointment.notes}</AppText> : null}
      </Card>

      {appointment.status === 'CHECKED_IN' ? (
        <Card>
          <AppText variant="heading">✅ You’re checked in</AppText>
          <AppText muted>Take a seat. The team knows you’re here.</AppText>
        </Card>
      ) : appointment.status === 'BOOKED' && isCheckInOpen(appointment.startsAt) ? (
        <Card>
          <AppText variant="heading">At the clinic?</AppText>
          <AppText muted>Scan the QR code at reception to check in.</AppText>
        </Card>
      ) : null}

      <Card>
        <AppText variant="heading">{appointment.clinic.name}</AppText>
        <AppText muted>{appointment.clinic.suburb}</AppText>
        <Button
          title={`Call ${appointment.clinic.phone}`}
          variant="secondary"
          onPress={() => void Linking.openURL(`tel:${appointment.clinic.phone.replace(/\s/g, '')}`)}
        />
      </Card>

      {canCancel && Platform.OS !== 'web' ? (
        <Card>
          <AppText muted>
            A reminder is sent one hour before. To see one now, send a test: lock the phone or go
            home, then tap the notification to come straight back here.
          </AppText>
          <Button
            title="Send a test reminder in 5 seconds"
            variant="secondary"
            onPress={async () => {
              const scheduled = await scheduleAppointmentReminder(appointment, { inSeconds: 5 });
              setReminderNote(
                scheduled ? 'Reminder on its way.' : 'Turn on notifications in Settings to get reminders.',
              );
            }}
          />
          {reminderNote ? <AppText variant="caption">{reminderNote}</AppText> : null}
        </Card>
      ) : null}

      {cancel.isError ? (
        <AppText color={theme.danger} accessibilityRole="alert">
          The appointment wasn’t cancelled. Try again.
        </AppText>
      ) : null}

      {canCancel ? (
        <Button
          testID="reschedule-appointment"
          title="Reschedule"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/reschedule/[id]', params: { id: appointment.id } })
          }
        />
      ) : null}

      {canCancel ? (
        <Button
          testID="cancel-appointment"
          title="Cancel appointment"
          variant="danger"
          onPress={() =>
            confirmAction({
              title: 'Cancel this appointment?',
              message: `${appointment.pet.name}, ${formatDateTime(appointment.startsAt, appointment.clinic.timeZone)}`,
              confirmLabel: 'Cancel appointment',
              // Optimistic: the status flips at once; it rolls back if the server refuses.
              onConfirm: () => {
                track('appointment_cancelled', { offline: !onlineManager.isOnline() });
                cancel.mutate(appointment.id);
              },
            })
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  flex: { flex: 1 },
});
