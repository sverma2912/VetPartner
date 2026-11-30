import type { Appointment } from '@/api/hooks';

import { isUpcoming } from './format';

/** Upcoming = booked and still in the future. Everything else is history. */
export function groupAppointments(appointments: Appointment[], now: number = Date.now()) {
  const upcoming: Appointment[] = [];
  const past: Appointment[] = [];
  for (const a of appointments) {
    (isUpcoming(a, now) ? upcoming : past).push(a);
  }
  past.reverse(); // most recent first
  return { upcoming, past };
}

/**
 * FlashList takes one flat array. Section headers become rows of their own, and
 * each row carries a `type` so FlashList only recycles a header view as a header
 * and a card view as a card (see getItemType in the screen).
 */
export type AppointmentRow =
  | { type: 'header'; key: string; title: string }
  | { type: 'appointment'; key: string; appointment: Appointment };

export function toAppointmentRows(appointments: Appointment[], now: number = Date.now()): AppointmentRow[] {
  const { upcoming, past } = groupAppointments(appointments, now);
  const rows: AppointmentRow[] = [];
  const addSection = (title: string, items: Appointment[]) => {
    if (items.length === 0) return;
    rows.push({ type: 'header', key: `header-${title}`, title });
    for (const appointment of items) rows.push({ type: 'appointment', key: appointment.id, appointment });
  };
  addSection('Upcoming', upcoming);
  addSection('Past and cancelled', past);
  return rows;
}
