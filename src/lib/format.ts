import type { AppointmentReason, AppointmentStatus, Species } from '@/gql/graphql';

const LOCALE = 'en-AU';

/** Still booked and not yet started. */
export function isUpcoming(
  appointment: { status: AppointmentStatus; startsAt: string },
  now: number = Date.now(),
): boolean {
  return appointment.status === 'BOOKED' && new Date(appointment.startsAt).getTime() > now;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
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
