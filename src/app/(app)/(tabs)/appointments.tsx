/**
 * Appointments list, rendered with FlashList.
 *
 * FlashList recycles row views as you scroll instead of creating new ones, so a
 * clinic customer with years of history scrolls as smoothly as one with three
 * visits. Rows are typed (header / appointment) so views are only reused for
 * rows of the same kind.
 *
 * Row components are not wrapped in React.memo: the React Compiler (enabled in
 * app.json) memoises them automatically.
 */
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAppointments } from '@/api/hooks';
import { AppointmentCard } from '@/components/appointment-card';
import { AppText, Button, LoadingView, MessageView } from '@/components/kit';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { toAppointmentRows, type AppointmentRow } from '@/lib/appointment-rows';

function renderRow({ item }: { item: AppointmentRow }) {
  if (item.type === 'header') {
    return (
      <AppText variant="heading" accessibilityRole="header" style={styles.header}>
        {item.title}
      </AppText>
    );
  }
  return (
    <View style={styles.item}>
      <AppointmentCard appointment={item.appointment} />
    </View>
  );
}

function Footer() {
  return (
    <View style={styles.footer}>
      <Button title="Book an appointment" onPress={() => router.push('/book')} />
    </View>
  );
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

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.column}>
        <FlashList
          data={toAppointmentRows(data)}
          renderItem={renderRow}
          keyExtractor={(row) => row.key}
          getItemType={(row) => row.type}
          contentContainerStyle={styles.content}
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListEmptyComponent={<MessageView title="No appointments yet" />}
          ListFooterComponent={Footer}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  content: { padding: Spacing.three },
  header: { marginTop: Spacing.three, marginBottom: Spacing.two },
  item: { marginBottom: Spacing.two },
  footer: { marginTop: Spacing.four },
});
