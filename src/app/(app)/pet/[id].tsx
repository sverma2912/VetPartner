import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePet } from '@/api/hooks';
import { AppointmentCard } from '@/components/appointment-card';
import { PetAvatar } from '@/components/pet-avatar';
import {
  AppText,
  Badge,
  Button,
  Card,
  LoadingView,
  MessageView,
  Row,
  Screen,
  Section,
} from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PetPhotoPicker } from '@/features/pets/photo-picker';
import { formatAge, formatDate, vaccinationStatus } from '@/lib/format';

export default function PetScreen() {
  // The [id] in the file name becomes a route param. A deep link to
  // pawportal://pet/pet-2 lands here with id = "pet-2".
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: pet, isPending, isError, refetch, isRefetching, fetchStatus } = usePet(id);

  if (isPending) {
    return fetchStatus === 'paused' ? (
      <MessageView title="You're offline" body="This pet hasn't been saved on this device yet." />
    ) : (
      <LoadingView />
    );
  }
  if (isError) {
    return <MessageView title="We couldn't load this pet" actionTitle="Try again" onAction={() => void refetch()} />;
  }
  if (!pet) {
    return <MessageView title="Pet not found" body="This link may be out of date." />;
  }

  const appointments = [...pet.appointments].sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <Stack.Screen options={{ title: pet.name }} />
      <Row style={styles.header}>
        <PetAvatar name={pet.name} species={pet.species} photoUrl={pet.photoUrl} size={88} />
        <View style={styles.flex}>
          <AppText variant="title" accessibilityRole="header">
            {pet.name}
          </AppText>
          <AppText muted>{pet.breed}</AppText>
        </View>
      </Row>
      <PetPhotoPicker petId={pet.id} petName={pet.name} />

      <Card>
        <Fact label="Age" value={formatAge(pet.birthDate)} />
        <Fact label="Born" value={formatDate(pet.birthDate)} />
        <Fact label="Weight" value={`${pet.weightKg} kg`} />
      </Card>

      <Section title="Vaccinations">
        {pet.vaccinations.length === 0 ? (
          <AppText muted>No vaccinations on record.</AppText>
        ) : (
          <Card>
            {pet.vaccinations.map((v, i) => (
              <View key={v.id} style={[styles.vaccine, i > 0 && [styles.vaccineDivider, { borderTopColor: theme.border }]]}>
                <Row style={styles.fact}>
                  <AppText variant="label">{v.name}</AppText>
                  <VaccinationBadge dueOn={v.dueOn} />
                </Row>
                <AppText variant="caption" muted>
                  Given {formatDate(v.givenOn)}
                  {v.dueOn ? ` · next due ${formatDate(v.dueOn)}` : ''}
                </AppText>
              </View>
            ))}
          </Card>
        )}
        {pet.vaccinations.some((v) => {
          const kind = vaccinationStatus(v.dueOn).kind;
          return kind === 'overdue' || kind === 'dueSoon';
        }) ? (
          <Button
            title="Book a vaccination"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/book', params: { petId: pet.id, reason: 'VACCINATION' } })
            }
          />
        ) : null}
      </Section>

      <Section title="Appointments">
        {appointments.length === 0 ? (
          <AppText muted>No appointments for {pet.name} yet.</AppText>
        ) : (
          appointments.map((a) => <AppointmentCard key={a.id} appointment={a} />)
        )}
        <Button
          title={`Book for ${pet.name}`}
          onPress={() => router.push({ pathname: '/book', params: { petId: pet.id } })}
        />
      </Section>
    </Screen>
  );
}

function VaccinationBadge({ dueOn }: { dueOn: string | null }) {
  const status = vaccinationStatus(dueOn);
  switch (status.kind) {
    case 'overdue':
      return <Badge label={`Overdue ${status.days} ${status.days === 1 ? 'day' : 'days'}`} tone="bad" />;
    case 'dueSoon':
      return (
        <Badge
          label={status.days === 0 ? 'Due today' : `Due in ${status.days} ${status.days === 1 ? 'day' : 'days'}`}
          tone="warn"
        />
      );
    case 'upToDate':
      return <Badge label="Up to date" tone="good" />;
    case 'noBooster':
      return <Badge label="No booster needed" />;
  }
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Row style={styles.fact}>
      <AppText muted>{label}</AppText>
      <AppText variant="label">{value}</AppText>
    </Row>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.three },
  flex: { flex: 1 },
  fact: { justifyContent: 'space-between' },
  vaccine: { gap: Spacing.half, paddingVertical: Spacing.two },
  vaccineDivider: { borderTopWidth: StyleSheet.hairlineWidth },
});
