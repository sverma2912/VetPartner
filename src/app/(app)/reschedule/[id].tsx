/**
 * Move an appointment to a new slot.
 *
 * Online: wait for the server, because it can refuse (for example, the slot was
 * just taken). The optimistic change shows at once and rolls back on refusal,
 * and the reason is shown here so the user can pick another slot.
 * Offline: queue the change and go straight back, like cancel and book.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { onlineManager } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useAppointment, useRescheduleAppointment } from '@/api/hooks';
import { AppText, Button, Card, Chip, LoadingView, MessageView, Screen } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { toStartsAt, TIME_SLOTS, upcomingDays } from '@/features/booking/schema';
import { slotSchema, toSlot, type SlotValues } from '@/features/booking/slot';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, isUpcoming, reasonLabel } from '@/lib/format';
import { closeOr } from '@/lib/navigation';
import { track } from '@/monitoring/analytics';

/** GraphQL errors arrive as "message: {...json}"; show only the human part. */
function readableError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.split(': {')[0] || 'The appointment wasn’t moved. Try again.';
}

export default function RescheduleScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: appointment, isPending } = useAppointment(id);
  const reschedule = useRescheduleAppointment();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<SlotValues>({
    resolver: zodResolver(slotSchema),
    defaultValues: { day: '', time: '' },
  });

  if (isPending) return <LoadingView />;
  if (!appointment) return <MessageView title="Appointment not found" />;
  if (!isUpcoming(appointment)) {
    return <MessageView title="This appointment can’t be moved" body="Only upcoming bookings can be rescheduled." />;
  }

  const current = toSlot(appointment.startsAt);
  const detail = { pathname: '/appointment/[id]', params: { id: appointment.id } } as const;

  const onSubmit = async (values: SlotValues) => {
    setServerError(null);
    const input = { id: appointment.id, startsAt: toStartsAt(values.day, values.time).toISOString() };
    const offline = !onlineManager.isOnline();
    track('appointment_rescheduled', { offline });

    if (offline) {
      reschedule.mutate(input);
      closeOr(detail);
      return;
    }
    try {
      await reschedule.mutateAsync(input);
      closeOr(detail);
    } catch (error) {
      setServerError(readableError(error));
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Card>
        <AppText variant="heading">
          {appointment.pet.name} · {reasonLabel(appointment.reason)}
        </AppText>
        <AppText muted>Now: {formatDateTime(appointment.startsAt)}</AppText>
        <AppText muted>{appointment.clinic.name}</AppText>
      </Card>

      <Controller
        control={control}
        name="day"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <View style={styles.field}>
            <AppText variant="label">New day</AppText>
            <View accessibilityRole="radiogroup" accessibilityLabel="New day" style={styles.chips}>
              {upcomingDays().map((d) => (
                <Chip key={d.value} label={d.label} selected={value === d.value} onPress={() => onChange(d.value)} />
              ))}
            </View>
            {error ? (
              <AppText variant="caption" color={theme.danger} accessibilityRole="alert">
                {error.message}
              </AppText>
            ) : null}
          </View>
        )}
      />

      <Controller
        control={control}
        name="time"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <View style={styles.field}>
            <AppText variant="label">New time</AppText>
            <View accessibilityRole="radiogroup" accessibilityLabel="New time" style={styles.chips}>
              {TIME_SLOTS.map((t) => (
                <Chip key={t} label={t} selected={value === t} onPress={() => onChange(t)} />
              ))}
            </View>
            {error ? (
              <AppText variant="caption" color={theme.danger} accessibilityRole="alert">
                {error.message}
              </AppText>
            ) : null}
          </View>
        )}
      />

      {serverError ? (
        <Card style={{ backgroundColor: theme.dangerSoft, borderColor: theme.dangerSoft }}>
          <AppText color={theme.danger} accessibilityRole="alert">
            {serverError}
          </AppText>
        </Card>
      ) : null}

      <Button
        testID="submit-reschedule"
        title="Move appointment"
        loading={isSubmitting}
        onPress={handleSubmit((values) => {
          if (values.day === current.day && values.time === current.time) {
            closeOr(detail); // nothing changed
            return;
          }
          return onSubmit(values);
        })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
