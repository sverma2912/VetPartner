import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip } from '@/components/kit';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { speciesEmoji } from '@/lib/format';

import { petSchema, SPECIES, type PetFormValues } from './schema';

const SPECIES_LABELS: Record<(typeof SPECIES)[number], string> = {
  DOG: 'Dog',
  CAT: 'Cat',
  RABBIT: 'Rabbit',
  BIRD: 'Bird',
  OTHER: 'Other',
};

export function PetForm({ onSubmit }: { onSubmit: (values: PetFormValues) => void }) {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<PetFormValues>({
    resolver: zodResolver(petSchema),
    defaultValues: { name: '', species: 'DOG', breed: '', birthDate: '', weightKg: '' },
    // Validate on blur first, then live while the user corrects a field.
    mode: 'onTouched',
  });

  return (
    <View style={styles.form}>
      <Controller
        control={control}
        name="name"
        render={({ field: { ref, value, onChange, onBlur } }) => (
          <TextField
            ref={ref}
            testID="pet-name"
            label="Name"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => setFocus('breed')}
            error={errors.name?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="species"
        render={({ field: { value, onChange } }) => (
          <View style={styles.field}>
            <AppText variant="label">Species</AppText>
            <View accessibilityRole="radiogroup" accessibilityLabel="Species" style={styles.chips}>
              {SPECIES.map((s) => (
                <Chip
                  key={s}
                  label={`${speciesEmoji(s)} ${SPECIES_LABELS[s]}`}
                  selected={value === s}
                  onPress={() => onChange(s)}
                />
              ))}
            </View>
          </View>
        )}
      />

      <Controller
        control={control}
        name="breed"
        render={({ field: { ref, value, onChange, onBlur } }) => (
          <TextField
            ref={ref}
            testID="pet-breed"
            label="Breed"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => setFocus('birthDate')}
            error={errors.breed?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="birthDate"
        render={({ field: { ref, value, onChange, onBlur } }) => (
          <TextField
            ref={ref}
            testID="pet-birth-date"
            label="Birth date"
            hint="YYYY-MM-DD. A best guess is fine."
            placeholder="2021-03-14"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            keyboardType="numbers-and-punctuation"
            returnKeyType="next"
            onSubmitEditing={() => setFocus('weightKg')}
            error={errors.birthDate?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="weightKg"
        render={({ field: { ref, value, onChange, onBlur } }) => (
          <TextField
            ref={ref}
            testID="pet-weight"
            label="Weight (kg)"
            placeholder="4.5"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            keyboardType="decimal-pad"
            error={errors.weightKg?.message}
          />
        )}
      />

      <AppText variant="caption" color={theme.textSecondary}>
        Your clinic can update these details at your next visit.
      </AppText>

      <Button
        testID="submit-pet"
        title="Add pet"
        loading={isSubmitting}
        onPress={handleSubmit(onSubmit)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.four },
  field: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
