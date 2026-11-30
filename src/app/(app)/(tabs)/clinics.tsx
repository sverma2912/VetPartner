/**
 * Clinic finder: search by name or suburb, optionally sort by distance.
 *
 * - Search filters as you type. useDeferredValue keeps typing smooth: React
 *   renders the input first and the filtered list a moment later if it's slow.
 * - Location is asked for only when the person taps "Sort by distance", once,
 *   with "while using the app" access. The position is kept in memory for this
 *   screen only: never stored, never sent to the API.
 * - Each clinic shows its local time now, which matters across AU/NZ zones.
 */
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { useClinics, type Clinic } from '@/api/hooks';
import { AppText, Badge, Button, Card, LoadingView, MessageView, Row, Screen } from '@/components/kit';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { directionsUrl, distanceKm, formatDistance, type LatLng } from '@/lib/geo';
import { deviceMatchesZone, zoneAbbreviation } from '@/lib/timezone';

type LocationState =
  | { kind: 'idle' }
  | { kind: 'locating' }
  | { kind: 'found'; position: LatLng }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'failed' };

export function matchesSearch(clinic: Pick<Clinic, 'name' | 'suburb' | 'address'>, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = `${clinic.name} ${clinic.suburb} ${clinic.address}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

function localTimeAt(timeZone: string): string {
  const now = new Date();
  const time = now.toLocaleTimeString('en-AU', { timeZone, hour: 'numeric', minute: '2-digit' });
  return deviceMatchesZone(now.toISOString(), timeZone)
    ? `${time} there`
    : `${time} there (${zoneAbbreviation(now.toISOString(), timeZone)})`;
}

export default function ClinicsScreen() {
  const theme = useTheme();
  const clinics = useClinics();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [location, setLocation] = useState<LocationState>({ kind: 'idle' });

  const locate = async () => {
    setLocation({ kind: 'locating' });
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocation({ kind: 'denied', canAskAgain: permission.canAskAgain });
        return;
      }
      // Balanced accuracy (~100 m) is plenty for "which clinic is closest" and saves battery.
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ kind: 'found', position: position.coords });
    } catch {
      setLocation({ kind: 'failed' });
    }
  };

  if (clinics.isPending) return <LoadingView label="Loading clinics…" />;
  if (clinics.isError) {
    return <MessageView title="We couldn't load clinics" actionTitle="Try again" onAction={() => void clinics.refetch()} />;
  }

  const here = location.kind === 'found' ? location.position : null;
  const results = clinics.data
    .filter((c) => matchesSearch(c, deferredQuery))
    .map((c) => ({ clinic: c, km: here ? distanceKm(here, c) : null }))
    .sort((a, b) => (a.km !== null && b.km !== null ? a.km - b.km : a.clinic.name.localeCompare(b.clinic.name)));

  return (
    <Screen refreshing={clinics.isRefetching} onRefresh={() => void clinics.refetch()}>
      <TextField
        label="Search clinics"
        placeholder="Name or suburb"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />

      <View style={styles.locate}>
        {location.kind === 'found' ? (
          <AppText variant="caption" muted accessibilityLiveRegion="polite">
            Sorted by distance from you.
          </AppText>
        ) : (
          <Button
            title="Sort by distance"
            variant="secondary"
            loading={location.kind === 'locating'}
            onPress={() => void locate()}
          />
        )}
        {location.kind === 'denied' ? (
          <View style={styles.notice}>
            <AppText variant="caption" muted accessibilityRole="alert">
              Without your location, clinics are listed by name.
            </AppText>
            {!location.canAskAgain && Platform.OS !== 'web' ? (
              <Button title="Allow location in Settings" variant="secondary" onPress={() => void Linking.openSettings()} />
            ) : null}
          </View>
        ) : null}
        {location.kind === 'failed' ? (
          <AppText variant="caption" color={theme.danger} accessibilityRole="alert">
            Your location couldn’t be found. Clinics are listed by name.
          </AppText>
        ) : null}
      </View>

      <AppText variant="caption" muted accessibilityLiveRegion="polite">
        {results.length === 1 ? '1 clinic' : `${results.length} clinics`}
        {deferredQuery ? ` matching “${deferredQuery}”` : ''}
      </AppText>

      {results.length === 0 ? (
        <MessageView title="No clinics match" body="Try a suburb, or part of the clinic’s name." />
      ) : (
        results.map(({ clinic, km }) => <ClinicCard key={clinic.id} clinic={clinic} km={km} />)
      )}
    </Screen>
  );
}

function ClinicCard({ clinic, km }: { clinic: Clinic; km: number | null }) {
  return (
    <Card>
      <Row style={styles.between}>
        <AppText variant="heading" style={styles.flex} accessibilityRole="header">
          {clinic.name}
        </AppText>
        {km !== null ? <Badge label={formatDistance(km)} /> : null}
      </Row>
      <AppText muted>{clinic.address}</AppText>
      <AppText variant="caption" muted>
        {clinic.openingHours} · {localTimeAt(clinic.timeZone)}
      </AppText>
      <Row style={styles.actions}>
        <View style={styles.flex}>
          <Button
            title="Call"
            variant="secondary"
            onPress={() => void Linking.openURL(`tel:${clinic.phone.replace(/\s/g, '')}`)}
          />
        </View>
        <View style={styles.flex}>
          <Button
            title="Directions"
            variant="secondary"
            onPress={() =>
              void Linking.openURL(directionsUrl({ ...clinic, label: `${clinic.name}, ${clinic.address}` }))
            }
          />
        </View>
      </Row>
      <Button
        title="Book here"
        onPress={() => router.push({ pathname: '/book', params: { clinicId: clinic.id } })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  locate: { gap: Spacing.two },
  notice: { gap: Spacing.two },
  between: { justifyContent: 'space-between' },
  flex: { flex: 1 },
  actions: { gap: Spacing.two },
});
