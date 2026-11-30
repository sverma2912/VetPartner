import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePet } from '@/api/hooks';
import { AppointmentCard } from '@/components/appointment-card';
import { AppText, Button, Card, LoadingView, MessageView, Row, Screen, Section } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { formatAge, formatDate, speciesEmoji } from '@/lib/format';

export default function PetScreen() {
  // The [id] in the file name becomes a route param. A deep link to
  // pawportal://pet/pet-2 lands here with id = "pet-2".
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
        <AppText style={styles.emoji}>{speciesEmoji(pet.species)}</AppText>
        <View style={styles.flex}>
          <AppText variant="title" accessibilityRole="header">
            {pet.name}
          </AppText>
          <AppText muted>{pet.breed}</AppText>
        </View>
      </Row>

      <Card>
        <Fact label="Age" value={formatAge(pet.birthDate)} />
        <Fact label="Born" value={formatDate(pet.birthDate)} />
        <Fact label="Weight" value={`${pet.weightKg} kg`} />
      </Card>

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
  emoji: { fontSize: 52, lineHeight: 64 },
  flex: { flex: 1 },
  fact: { justifyContent: 'space-between' },
});
