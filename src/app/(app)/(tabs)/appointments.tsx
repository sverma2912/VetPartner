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
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAppointmentHistory, useAppointments } from '@/api/hooks';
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

function Header() {
  return (
    <View style={styles.headerAction}>
      <Button title="Book an appointment" onPress={() => router.push('/book')} />
    </View>
  );
}

/**
 * The end of the list. Scrolling to it loads the next page automatically
 * (onEndReached); the "Show older" button is there too, because screen-reader
 * and keyboard users can't always trigger a scroll-based load.
 */
function HistoryFooter({ history }: { history: ReturnType<typeof useAppointmentHistory> }) {
  const theme = useTheme();
  if (history.isFetchingNextPage) return <ActivityIndicator style={styles.footer} color={theme.primary} />;
  if (history.isFetchNextPageError) {
    return (
      <View style={styles.footer}>
        <AppText muted style={styles.center}>
          Older appointments didn’t load.
        </AppText>
        <Button title="Try again" variant="secondary" onPress={() => void history.fetchNextPage()} />
      </View>
    );
  }
  if (history.hasNextPage) {
    return (
      <View style={styles.footer}>
        <Button title="Show older appointments" variant="secondary" onPress={() => void history.fetchNextPage()} />
      </View>
    );
  }
  if (history.isSuccess && history.data.length > 0) {
    return (
      <AppText variant="caption" muted style={[styles.footer, styles.center]}>
        That’s all your appointments.
      </AppText>
    );
  }
  return null;
}

export default function AppointmentsScreen() {
  const theme = useTheme();
  const { data, isPending, isError, isRefetching, refetch, fetchStatus } = useAppointments();
  const history = useAppointmentHistory();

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
          data={toAppointmentRows(data, history.data)}
          renderItem={renderRow}
          keyExtractor={(row) => row.key}
          getItemType={(row) => row.type}
          contentContainerStyle={styles.content}
          refreshing={isRefetching || (history.isRefetching && !history.isFetchingNextPage)}
          onRefresh={() => {
            void refetch();
            void history.refetch();
          }}
          // Start loading the next page when the user is half a screen from the end.
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (history.hasNextPage && !history.isFetchingNextPage && !history.isFetchNextPageError) {
              void history.fetchNextPage();
            }
          }}
          ListHeaderComponent={Header}
          ListEmptyComponent={<MessageView title="No appointments yet" />}
          ListFooterComponent={<HistoryFooter history={history} />}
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
  headerAction: { marginBottom: Spacing.two },
  footer: { marginTop: Spacing.three, marginBottom: Spacing.four, gap: Spacing.two },
  center: { textAlign: 'center' },
});
