/**
 * A day + time slot, used when rescheduling. Like booking, it is read in the
 * clinic's time zone when one is given.
 */
import { z } from 'zod';

import { toZonedSlot } from '@/lib/timezone';

import { toStartsAt } from './schema';

const slotFields = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a day'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time'),
});

export type SlotValues = z.infer<typeof slotFields>;

export function makeSlotSchema(timeZone?: string) {
  return slotFields.refine(
    (v) => {
      const startsAt = toStartsAt(v.day, v.time, timeZone);
      return Number.isNaN(startsAt.getTime()) || startsAt.getTime() > Date.now();
    },
    { path: ['time'], message: 'Choose a time in the future' },
  );
}

/** Device-time rules, for code that has no clinic. */
export const slotSchema = makeSlotSchema();

const pad = (n: number) => String(n).padStart(2, '0');

/** The day and time of an ISO date-time as form values, in `timeZone` or the device's zone. */
export function toSlot(iso: string, timeZone?: string): SlotValues {
  if (timeZone) return toZonedSlot(iso, timeZone);
  const d = new Date(iso);
  return {
    day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}
