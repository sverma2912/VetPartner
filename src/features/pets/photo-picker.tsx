/**
 * "Choose photo" / "Take photo" buttons for the pet screen, with every outcome
 * handled: cancelled, permission denied (and blocked for good), offline, upload
 * failed, and success.
 */
import { onlineManager } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useSetPetPhoto } from '@/api/hooks';
import { AppText, Button } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { reportError } from '@/monitoring/sentry';

import { pickPetPhoto, type PhotoSource } from './photo';

type Notice = { tone: 'error' | 'info'; text: string; openSettings?: boolean };

export function PetPhotoPicker({ petId, petName }: { petId: string; petName: string }) {
  const theme = useTheme();
  const upload = useSetPetPhoto();
  const [busy, setBusy] = useState<PhotoSource | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const choose = async (source: PhotoSource) => {
    setNotice(null);
    if (!onlineManager.isOnline()) {
      setNotice({ tone: 'info', text: 'Photos can be added when you’re back online.' });
      return;
    }
    setBusy(source);
    try {
      const result = await pickPetPhoto(source);
      if (result.kind === 'cancelled') return;
      if (result.kind === 'denied') {
        setNotice(
          result.canAskAgain
            ? { tone: 'info', text: 'PawPortal needs camera access to take a photo.' }
            : {
                tone: 'error',
                text: 'Camera access is turned off for PawPortal. You can turn it on in Settings.',
                openSettings: Platform.OS !== 'web',
              },
        );
        return;
      }
      await upload.mutateAsync({
        petId,
        imageBase64: result.photo.base64,
        mimeType: result.photo.mimeType,
      });
      setNotice({ tone: 'info', text: `New photo of ${petName} saved.` });
    } catch (error) {
      reportError(error, { action: 'set_pet_photo' });
      setNotice({ tone: 'error', text: 'The photo wasn’t saved. Try again, or try a different photo.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button
            testID="choose-photo"
            title="Choose photo"
            variant="secondary"
            loading={busy === 'library'}
            disabled={busy !== null}
            onPress={() => void choose('library')}
          />
        </View>
        <View style={styles.flex}>
          <Button
            testID="take-photo"
            title="Take photo"
            variant="secondary"
            loading={busy === 'camera'}
            disabled={busy !== null}
            onPress={() => void choose('camera')}
          />
        </View>
      </View>
      {notice ? (
        <View style={styles.notice}>
          <AppText
            variant="caption"
            accessibilityRole={notice.tone === 'error' ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
            color={notice.tone === 'error' ? theme.danger : theme.textSecondary}>
            {notice.text}
          </AppText>
          {notice.openSettings ? (
            <Button title="Open Settings" variant="secondary" onPress={() => void Linking.openSettings()} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  notice: { gap: Spacing.two },
});
