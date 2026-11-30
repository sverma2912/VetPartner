import { router } from 'expo-router';
import { View } from 'react-native';

import type { Appointment } from '@/api/hooks';
import { isPendingSync } from '@/api/mutations';
import { formatDateTime, reasonLabel, speciesEmoji, statusLabel } from '@/lib/format';

import { AppText, Badge, Card, Row } from './kit';

export function StatusBadge({ appointment }: { appointment: Appointment }) {
  if (isPendingSync(appointment)) return <Badge label="Waiting to sync" tone="warn" />;
  const tone =
    appointment.status === 'BOOKED' || appointment.status === 'CHECKED_IN'
      ? 'good'
      : appointment.status === 'CANCELLED'
        ? 'bad'
        : 'neutral';
  return <Badge label={statusLabel(appointment.status)} tone={tone} />;
}

export function AppointmentCard({ appointment }: { appointment: Appointment }) {
  // A placeholder created while offline has no server id yet, so it cannot be opened.
  const pending = isPendingSync(appointment);
  return (
    <Card
      // One sentence a screen reader can read in a single swipe, status included.
      accessibilityLabel={[
        appointment.pet.name,
        reasonLabel(appointment.reason),
        formatDateTime(appointment.startsAt, appointment.clinic.timeZone),
        appointment.clinic.name,
        pending ? 'waiting to sync' : statusLabel(appointment.status),
      ].join(', ')}
      onPress={
        pending
          ? undefined
          : () => router.push({ pathname: '/appointment/[id]', params: { id: appointment.id } })
      }>
      <Row style={{ justifyContent: 'space-between' }}>
        <AppText variant="label" muted>
          {formatDateTime(appointment.startsAt, appointment.clinic.timeZone)}
        </AppText>
        <StatusBadge appointment={appointment} />
      </Row>
      <Row>
        <AppText variant="heading">{speciesEmoji(appointment.pet.species)}</AppText>
        <View style={{ flex: 1 }}>
          <AppText variant="heading">
            {appointment.pet.name} · {reasonLabel(appointment.reason)}
          </AppText>
          <AppText muted>
            {appointment.clinic.name}, {appointment.clinic.suburb}
          </AppText>
        </View>
      </Row>
    </Card>
  );
}
