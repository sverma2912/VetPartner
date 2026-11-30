/**
 * A day + time slot, shared by booking and rescheduling.
 */
import { z } from 'zod';

import { toStartsAt } from './schema';

export const slotSchema = z
  .object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a day'),
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time'),
  })
  .refine(
    (v) => {
      const startsAt = toStartsAt(v.day, v.time);
      return Number.isNaN(startsAt.getTime()) || startsAt.getTime() > Date.now();
    },
    { path: ['time'], message: 'Choose a time in the future' },
  );

export type SlotValues = z.infer<typeof slotSchema>;

const pad = (n: number) => String(n).padStart(2, '0');

/** The day and time of an ISO date-time, in local time, as form values. */
export function toSlot(iso: string): SlotValues {
  const d = new Date(iso);
  return {
    day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}
