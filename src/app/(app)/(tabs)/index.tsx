import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAppointments, useMe, usePets } from '@/api/hooks';
import { isPendingSync } from '@/api/mutations';
import { AppointmentCard } from '@/components/appointment-card';
import { PetAvatar } from '@/components/pet-avatar';
import {
  AppText,
  Badge,
  Button,
  Card,
  LoadingView,
  MessageView,
  Screen,
  Section,
} from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { formatAge, isUpcoming } from '@/lib/format';

export default function HomeScreen() {
  const me = useMe();
  const pets = usePets();
  const appointments = useAppointments();

  const refetchAll = () => {
    void me.refetch();
    void pets.refetch();
    void appointments.refetch();
  };

  // isPending is true only when there is no data at all (not even cached data).
  if (pets.isPending || appointments.isPending) {
    // Offline with an empty cache: the queries are paused, not failing.
    if (pets.fetchStatus === 'paused' || appointments.fetchStatus === 'paused') {
      return (
        <MessageView
          title="You're offline"
          body="Connect once to load your pets. After that they are available offline."
        />
      );
    }
    return <LoadingView label="Loading your pets…" />;
  }

  if (pets.isError || appointments.isError) {
    return (
      <MessageView
        title="We couldn't load your pets"
        body="Check that the API is running (npm run server), then try again."
        actionTitle="Try again"
        onAction={refetchAll}
      />
    );
  }

  const next = appointments.data.find((a) => isUpcoming(a));
  const firstName = me.data?.name.split(' ')[0];

  return (
    <Screen
      refreshing={pets.isRefetching || appointments.isRefetching}
      onRefresh={refetchAll}>
      <AppText variant="title" accessibilityRole="header">
        {firstName ? `Hi ${firstName}` : 'Hi there'}
      </AppText>

      <Section title="Next appointment">
        {next ? (
          <AppointmentCard appointment={next} />
        ) : (
          <Card>
            <AppText muted>Nothing booked. Book a visit when you’re ready.</AppText>
          </Card>
        )}
        <Button testID="book-button" title="Book an appointment" onPress={() => router.push('/book')} />
      </Section>

      <Section title="Your pets">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pets}>
          {pets.data.map((pet) => {
            // A pet added offline has no server id yet, so it can't be opened.
            const pending = isPendingSync(pet);
            return (
              <Card
                key={pet.id}
                style={styles.pet}
                accessibilityLabel={`${pet.name}, ${pet.breed}${pending ? ', waiting to sync' : ''}`}
                onPress={
                  pending
                    ? undefined
                    : () => router.push({ pathname: '/pet/[id]', params: { id: pet.id } })
                }>
                <PetAvatar name={pet.name} species={pet.species} photoUrl={pet.photoUrl} size={48} />
                <View>
                  <AppText variant="heading">{pet.name}</AppText>
                  <AppText variant="caption" muted numberOfLines={1}>
                    {pet.breed}
                  </AppText>
                  <AppText variant="caption" muted>
                    {formatAge(pet.birthDate)}
                  </AppText>
                </View>
                {pending ? <Badge label="Waiting to sync" tone="warn" /> : null}
              </Card>
            );
          })}
          <Card
            style={[styles.pet, styles.addPet]}
            accessibilityLabel="Add a pet"
            onPress={() => router.push('/pet/new')}>
            <AppText style={styles.emoji}>＋</AppText>
            <AppText variant="heading">Add a pet</AppText>
          </Card>
        </ScrollView>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pets: { gap: Spacing.three, paddingRight: Spacing.three },
  pet: { width: 150 },
  addPet: { justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed' },
  emoji: { fontSize: 36, lineHeight: 44 },
});
