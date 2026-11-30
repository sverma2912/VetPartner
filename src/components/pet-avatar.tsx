/**
 * A pet's photo, or its species emoji when there is none.
 *
 * expo-image caches to memory and disk, so a photo downloads once and then shows
 * instantly, including offline. The URL changes with each upload (?v=), so a new
 * photo is never hidden behind an old cached one.
 */
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { Species } from '@/gql/graphql';
import { useTheme } from '@/hooks/use-theme';
import { speciesEmoji } from '@/lib/format';

import { AppText } from './kit';

export function PetAvatar({
  name,
  species,
  photoUrl,
  size = 56,
}: {
  name: string;
  species: Species;
  photoUrl: string | null;
  size?: number;
}) {
  const theme = useTheme();
  const frame = { width: size, height: size, borderRadius: size * 0.3 };

  if (!photoUrl) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${name} has no photo`}
        style={[styles.center, frame, { backgroundColor: theme.primarySoft }]}>
        <AppText style={{ fontSize: size * 0.55, lineHeight: size * 0.7 }}>{speciesEmoji(species)}</AppText>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: photoUrl }}
      style={[frame, { backgroundColor: theme.primarySoft }]}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={150}
      accessibilityLabel={`Photo of ${name}`}
      accessible
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
