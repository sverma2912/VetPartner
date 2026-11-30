import { findCheckIn, isCheckInOpen } from '../check-in';

const now = Date.parse('2026-12-03T00:00:00Z');
const at = (minutesFromNow: number) => new Date(now + minutesFromNow * 60_000).toISOString();
const appt = (id: string, minutesFromNow: number, status = 'BOOKED', clinic = 'clinic-1') => ({
  id,
  status,
  startsAt: at(minutesFromNow),
  clinic: { id: clinic },
});

describe('isCheckInOpen', () => {
  it.each([
    [61, false], // more than an hour early
    [60, true], //  exactly an hour early
    [0, true],
    [-30, true], // half an hour late
    [-31, false],
  ])('appointment in %s min → %s', (minutes, open) => {
    expect(isCheckInOpen(at(minutes), now)).toBe(open);
  });
});

describe('findCheckIn', () => {
  it('finds the booking at the scanned clinic whose window is open', () => {
    const result = findCheckIn([appt('other-clinic', 10, 'BOOKED', 'clinic-2'), appt('mine', 20)], 'clinic-1', now);
    expect(result).toMatchObject({ kind: 'ready', appointment: { id: 'mine' } });
  });

  it('picks the soonest when two pets are booked together', () => {
    const result = findCheckIn([appt('second', 30), appt('first', 15)], 'clinic-1', now);
    expect(result).toMatchObject({ kind: 'ready', appointment: { id: 'first' } });
  });

  it('moves on to the next pet once the first is checked in', () => {
    const result = findCheckIn([appt('first', 15, 'CHECKED_IN'), appt('second', 30)], 'clinic-1', now);
    expect(result).toMatchObject({ kind: 'ready', appointment: { id: 'second' } });
  });

  it('says so when everything is already checked in', () => {
    expect(findCheckIn([appt('a', 5, 'CHECKED_IN')], 'clinic-1', now).kind).toBe('alreadyCheckedIn');
  });

  it('says it is too early for a booking later today', () => {
    expect(findCheckIn([appt('later', 180)], 'clinic-1', now)).toMatchObject({ kind: 'tooEarly' });
  });

  it('ignores cancelled bookings and other clinics', () => {
    expect(findCheckIn([appt('x', 5, 'CANCELLED'), appt('y', 5, 'BOOKED', 'clinic-3')], 'clinic-1', now).kind).toBe(
      'none',
    );
  });
});
