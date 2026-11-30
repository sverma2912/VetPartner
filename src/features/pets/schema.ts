/**
 * Add-pet form rules.
 *
 * Text inputs always hold strings, so the form values are strings too (weight
 * included). The schema checks that they parse, and toAddPetInput converts them
 * into the typed GraphQL input. Keeping the conversion in one function means the
 * form never holds a half-typed number like "4." as NaN.
 */
import { z } from 'zod';

import type { AddPetInput, Species } from '@/gql/graphql';

export const SPECIES = ['DOG', 'CAT', 'RABBIT', 'BIRD', 'OTHER'] as const satisfies readonly Species[];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses "2021-03-14" as a local date; null if it isn't a real calendar date (e.g. 2021-02-30). */
export function parseIsoDate(value: string): Date | null {
  if (!ISO_DATE.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

export const petSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(40, 'Keep the name under 40 characters'),
  species: z.enum(SPECIES, 'Choose a species'),
  breed: z.string().trim().min(1, 'Enter a breed, or "Mixed"').max(60, 'Keep the breed under 60 characters'),
  birthDate: z
    .string()
    .refine((v) => parseIsoDate(v) !== null, 'Use the format YYYY-MM-DD, e.g. 2021-03-14')
    .refine((v) => {
      const date = parseIsoDate(v);
      return date === null || date.getTime() <= Date.now();
    }, 'Birth date can’t be in the future')
    .refine((v) => {
      const date = parseIsoDate(v);
      return date === null || date.getFullYear() >= new Date().getFullYear() - 40;
    }, 'Check the year'),
  weightKg: z
    .string()
    .trim()
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), 'Enter a weight in kg, e.g. 4.5')
    .refine((v) => {
      const n = Number(v);
      return Number.isNaN(n) || (n > 0 && n <= 150);
    }, 'Weight must be between 0 and 150 kg'),
});

export type PetFormValues = z.infer<typeof petSchema>;

export function toAddPetInput(values: PetFormValues): AddPetInput {
  return {
    name: values.name.trim(),
    species: values.species,
    breed: values.breed.trim(),
    birthDate: values.birthDate,
    weightKg: Number(values.weightKg),
  };
}
