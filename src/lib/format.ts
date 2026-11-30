import type { AppointmentReason, AppointmentStatus, Species } from '@/gql/graphql';

import { deviceMatchesZone, zoneAbbreviation } from './timezone';

const LOCALE = 'en-AU';

/**
 * Still ahead, or happening now: booked and not started, or checked in within
 * the last 30 minutes (the owner is at the clinic). Matches the API's rule.
 */
export function isUpcoming(
  appointment: { status: AppointmentStatus; startsAt: string },
  now: number = Date.now(),
): boolean {
  const start = new Date(appointment.startsAt).getTime();
  if (appointment.status === 'BOOKED') return start > now;
  if (appointment.status === 'CHECKED_IN') return start > now - 30 * 60_000;
  return false;
}

/** Can still be cancelled or moved: booked, not started, not yet checked in. */
export function canChange(
  appointment: { status: AppointmentStatus; startsAt: string },
  now: number = Date.now(),
): boolean {
  return appointment.status === 'BOOKED' && new Date(appointment.startsAt).getTime() > now;
}

/**
 * "Thu, 3 Dec, 2:00 pm". Pass the clinic's time zone for appointments: the time
 * is then shown as it is at the clinic, and the zone is named ("2:00 pm NZDT")
 * whenever it differs from the phone's, so nobody turns up two hours early.
 */
export function formatDateTime(iso: string, timeZone?: string): string {
  const text = new Date(iso).toLocaleString(LOCALE, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
  if (!timeZone || deviceMatchesZone(iso, timeZone)) return text;
  return `${text} ${zoneAbbreviation(iso, timeZone)}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
}

export type VaccinationStatus =
  | { kind: 'overdue'; days: number }
  | { kind: 'dueSoon'; days: number }
  | { kind: 'upToDate' }
  | { kind: 'noBooster' };

/** Due within this many days counts as "due soon". */
export const DUE_SOON_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Compares calendar dates (local midnight to local midnight), so the time of day doesn't matter. */
export function vaccinationStatus(dueOn: string | null, now: Date = new Date()): VaccinationStatus {
  if (!dueOn) return { kind: 'noBooster' };
  const [y, m, d] = dueOn.split('-').map(Number);
  const due = new Date(y, m - 1, d).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((due - today) / DAY_MS);
  if (days < 0) return { kind: 'overdue', days: -days };
  if (days <= DUE_SOON_DAYS) return { kind: 'dueSoon', days };
  return { kind: 'upToDate' };
}

/** "3 yr 2 mo", or "5 mo" for a young animal. */
export function formatAge(birthDate: string, now: Date = new Date()): string {
  const born = new Date(birthDate);
  let months = (now.getFullYear() - born.getFullYear()) * 12 + (now.getMonth() - born.getMonth());
  if (now.getDate() < born.getDate()) months -= 1;
  months = Math.max(0, months);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} mo`;
  return rest === 0 ? `${years} yr` : `${years} yr ${rest} mo`;
}

const REASON_LABELS: Record<AppointmentReason, string> = {
  CHECKUP: 'Check-up',
  VACCINATION: 'Vaccination',
  DENTAL: 'Dental',
  SURGERY_CONSULT: 'Surgery consult',
  OTHER: 'Other',
};
export const reasonLabel = (reason: AppointmentReason) => REASON_LABELS[reason];

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  BOOKED: 'Booked',
  CHECKED_IN: 'Checked in',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};
export const statusLabel = (status: AppointmentStatus) => STATUS_LABELS[status];

const SPECIES_EMOJI: Record<Species, string> = {
  DOG: '🐶',
  CAT: '🐱',
  RABBIT: '🐰',
  BIRD: '🐦',
  OTHER: '🐾',
};
export const speciesEmoji = (species: Species) => SPECIES_EMOJI[species];
