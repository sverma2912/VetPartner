import { router } from 'expo-router';
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import { useAppointments, type Appointment } from '@/api/hooks';
import { AppointmentCard } from '@/components/appointment-card';
import { AppText, Button, LoadingView, MessageView } from '@/components/kit';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isUpcoming } from '@/lib/format';

/** Upcoming = booked and still in the future. Everything else is history. */
export function groupAppointments(appointments: Appointment[], now: number = Date.now()) {
  const upcoming: Appointment[] = [];
  const past: Appointment[] = [];
  for (const a of appointments) {
    (isUpcoming(a, now) ? upcoming : past).push(a);
  }
  past.reverse(); // most recent first
  return { upcoming, past };
}

export default function AppointmentsScreen() {
  const theme = useTheme();
  const { data, isPending, isError, isRefetching, refetch, fetchStatus } = useAppointments();

  if (isPending) {
    return fetchStatus === 'paused' ? (
      <MessageView title="You're offline" body="Appointments will appear once you have a connection." />
    ) : (
      <LoadingView label="Loading appointments…" />
    );
  }
  if (isError) {
    return (
      <MessageView
        title="We couldn't load your appointments"
        actionTitle="Try again"
        onAction={() => void refetch()}
      />
    );
  }

  const { upcoming, past } = groupAppointments(data);
  const sections = [
    { title: 'Upcoming', data: upcoming },
    { title: 'Past and cancelled', data: past },
  ].filter((s) => s.data.length > 0);

  return (
    <SectionList
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.list}
      sections={sections}
      keyExtractor={(item) => item.id}
      stickySectionHeadersEnabled={false}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={theme.primary} />
      }
      renderSectionHeader={({ section }) => (
        <AppText variant="heading" accessibilityRole="header" style={styles.header}>
          {section.title}
        </AppText>
      )}
      renderItem={({ item }) => (
        <View style={styles.item}>
          <AppointmentCard appointment={item} />
        </View>
      )}
      ListEmptyComponent={<MessageView title="No appointments yet" />}
      ListFooterComponent={
        <View style={styles.footer}>
          <Button title="Book an appointment" onPress={() => router.push('/book')} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
  },
  header: { marginTop: Spacing.three, marginBottom: Spacing.two },
  item: { marginBottom: Spacing.two },
  footer: { marginTop: Spacing.four },
});
