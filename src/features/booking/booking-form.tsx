/**
 * Booking form: React Hook Form holds the state, Zod (via zodResolver) validates.
 * - `Controller` connects custom inputs (the chip groups) to the form.
 * - Errors come from the schema, keyed by field name.
 * The form knows nothing about the network: it hands valid values to onSubmit.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, type Control, type FieldPath } from 'react-hook-form';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, Chip } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { reasonLabel } from '@/lib/format';

import {
  bookingSchema,
  NOTES_MAX,
  REASONS,
  TIME_SLOTS,
  upcomingDays,
  type BookingFormValues,
} from './schema';

type Option = { value: string; label: string };

export type BookingFormProps = {
  pets: { id: string; name: string }[];
  clinics: { id: string; name: string; suburb: string }[];
  defaultPetId?: string;
  defaultReason?: BookingFormValues['reason'];
  onSubmit: (values: BookingFormValues) => void;
};

export function BookingForm({ pets, clinics, defaultPetId, defaultReason, onSubmit }: BookingFormProps) {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      petId: pets.some((p) => p.id === defaultPetId) ? defaultPetId : pets.length === 1 ? pets[0].id : '',
      clinicId: '',
      reason: defaultReason ?? 'CHECKUP',
      day: '',
      time: '',
      notes: '',
    },
  });

  return (
    <View style={styles.form}>
      <ChoiceField
        control={control}
        name="petId"
        label="Who is it for?"
        options={pets.map((p) => ({ value: p.id, label: p.name }))}
      />
      <ChoiceField
        control={control}
        name="clinicId"
        label="Clinic"
        options={clinics.map((c) => ({ value: c.id, label: `${c.name}, ${c.suburb}` }))}
      />
      <ChoiceField
        control={control}
        name="reason"
        label="Reason"
        options={REASONS.map((r) => ({ value: r, label: reasonLabel(r) }))}
      />
      <ChoiceField control={control} name="day" label="Day" options={upcomingDays()} />
      <ChoiceField
        control={control}
        name="time"
        label="Time"
        options={TIME_SLOTS.map((t) => ({ value: t, label: t }))}
      />

      <Controller
        control={control}
        name="notes"
        render={({ field: { value, onChange, onBlur } }) => (
          <View style={styles.field}>
            <AppText variant="label" nativeID="notes-label">
              Notes for the vet (optional)
            </AppText>
            <TextInput
              testID="notes-input"
              accessibilityLabel="Notes for the vet (optional)"
              accessibilityLabelledBy="notes-label"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              multiline
              placeholder="Anything we should know?"
              placeholderTextColor={theme.textSecondary}
              style={[
                styles.input,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: errors.notes ? theme.danger : theme.inputBorder,
                },
              ]}
            />
            <AppText variant="caption" muted>
              {value.length}/{NOTES_MAX}
            </AppText>
            <FieldError message={errors.notes?.message} />
          </View>
        )}
      />

      <Button
        testID="submit-booking"
        title="Book appointment"
        loading={isSubmitting}
        onPress={handleSubmit(onSubmit)}
      />
    </View>
  );
}

function ChoiceField({
  control,
  name,
  label,
  options,
}: {
  control: Control<BookingFormValues>;
  name: FieldPath<BookingFormValues>;
  label: string;
  options: Option[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <View style={styles.field}>
          <AppText variant="label">{label}</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chips}>
            {options.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={value === option.value}
                onPress={() => onChange(option.value)}
              />
            ))}
          </View>
          <FieldError message={error?.message} />
        </View>
      )}
    />
  );
}

function FieldError({ message }: { message?: string }) {
  const theme = useTheme();
  if (!message) return null;
  return (
    <AppText variant="caption" color={theme.danger} accessibilityRole="alert">
      {message}
    </AppText>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.four },
  field: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
