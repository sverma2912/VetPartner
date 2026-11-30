import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './kit';

/**
 * Labelled text input with an optional hint and error, wired for screen readers.
 * `ref` is a plain prop in React 19; React Hook Form uses it for setFocus().
 */
export function TextField({
  ref,
  label,
  hint,
  error,
  style,
  ...inputProps
}: TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>>; label: string; hint?: string; error?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: error ? theme.danger : theme.inputBorder,
          },
          style,
        ]}
        {...inputProps}
      />
      {hint && !error ? (
        <AppText variant="caption" muted>
          {hint}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="caption" color={theme.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.two },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
});
