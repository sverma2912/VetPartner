/**
 * Booking form rules, written once with Zod.
 * The schema is used by React Hook Form (through zodResolver) and it also
 * gives the form its TypeScript type, so rules and types cannot drift apart.
 */
import { z } from 'zod';

import type { AppointmentReason, BookAppointmentInput } from '@/gql/graphql';

export const REASONS = [
  'CHECKUP',
  'VACCINATION',
  'DENTAL',
  'SURGERY_CONSULT',
  'OTHER',
] as const satisfies readonly AppointmentReason[];

export const NOTES_MAX = 280;

/** Combines a local day ("2026-12-03") and time ("14:30") into a Date. */
export function toStartsAt(day: string, time: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes, 0, 0);
}

export const bookingSchema = z
  .object({
    petId: z.string().min(1, 'Choose a pet'),
    clinicId: z.string().min(1, 'Choose a clinic'),
    reason: z.enum(REASONS, 'Choose a reason'),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a day'),
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time'),
    notes: z.string().trim().max(NOTES_MAX, `Keep notes under ${NOTES_MAX} characters`),
  })
  // A rule that needs two fields goes in a refinement; `path` says where the error shows.
  .refine(
    (v) => {
      const startsAt = toStartsAt(v.day, v.time);
      return Number.isNaN(startsAt.getTime()) || startsAt.getTime() > Date.now();
    },
    { path: ['time'], message: 'Choose a time in the future' },
  );

export type BookingFormValues = z.infer<typeof bookingSchema>;

export function toBookingInput(values: BookingFormValues): BookAppointmentInput {
  return {
    petId: values.petId,
    clinicId: values.clinicId,
    reason: values.reason,
    startsAt: toStartsAt(values.day, values.time).toISOString(),
    notes: values.notes ? values.notes : null,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The next `count` bookable days (clinics are closed on Sundays), starting tomorrow. */
export function upcomingDays(count = 10, from: Date = new Date()): { value: string; label: string }[] {
  const days: { value: string; label: string }[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (days.length < count) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() === 0) continue;
    days.push({
      value: `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())}`,
      label: cursor.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }),
    });
  }
  return days;
}

export const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00'] as const;
