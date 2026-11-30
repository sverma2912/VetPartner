/**
 * Check-in rules, shared by the app and the mock API so both agree.
 *
 * A clinic prints one QR code at reception. Scanning it opens
 * pawportal://check-in?clinic=<id>. The app then looks for the owner's booking
 * at that clinic whose check-in window is open: from 60 minutes before the
 * appointment until 30 minutes after it starts.
 */
export const CHECK_IN_OPENS_MIN = 60;
export const CHECK_IN_CLOSES_MIN = 30;

const MINUTE = 60_000;

type Candidate = { id: string; status: string; startsAt: string; clinic: { id: string } };

export function isCheckInOpen(startsAt: string, now: number = Date.now()): boolean {
  const start = new Date(startsAt).getTime();
  return now >= start - CHECK_IN_OPENS_MIN * MINUTE && now <= start + CHECK_IN_CLOSES_MIN * MINUTE;
}

export type CheckInMatch<T extends Candidate> =
  | { kind: 'ready'; appointment: T }
  | { kind: 'alreadyCheckedIn'; appointment: T }
  | { kind: 'tooEarly'; appointment: T }
  | { kind: 'none' };

/**
 * What scanning a clinic's code should do. If several bookings qualify (two pets
 * seen together), the soonest comes first; the screen lets the owner check in
 * each one.
 */
export function findCheckIn<T extends Candidate>(
  appointments: T[],
  clinicId: string,
  now: number = Date.now(),
): CheckInMatch<T> {
  const atClinic = appointments
    .filter((a) => a.clinic.id === clinicId && (a.status === 'BOOKED' || a.status === 'CHECKED_IN'))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const open = atClinic.filter((a) => isCheckInOpen(a.startsAt, now));
  const ready = open.find((a) => a.status === 'BOOKED');
  if (ready) return { kind: 'ready', appointment: ready };
  const done = open.find((a) => a.status === 'CHECKED_IN');
  if (done) return { kind: 'alreadyCheckedIn', appointment: done };

  // A booking later today at this clinic: tell them when check-in opens.
  const later = atClinic.find(
    (a) => a.status === 'BOOKED' && new Date(a.startsAt).getTime() > now && new Date(a.startsAt).getTime() - now < 24 * 60 * MINUTE,
  );
  if (later) return { kind: 'tooEarly', appointment: later };
  return { kind: 'none' };
}

/** When check-in opens for an appointment, as an ISO string. */
export function checkInOpensAt(startsAt: string): string {
  return new Date(new Date(startsAt).getTime() - CHECK_IN_OPENS_MIN * MINUTE).toISOString();
}
