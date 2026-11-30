import { toSlot } from '@/features/booking/slot';

import { DUE_SOON_DAYS, vaccinationStatus } from '../format';

describe('vaccinationStatus', () => {
  // Mid-afternoon, to prove the time of day doesn't shift the day count.
  const now = new Date(2026, 10, 30, 15, 45);

  it.each([
    [null, { kind: 'noBooster' }],
    ['2026-11-15', { kind: 'overdue', days: 15 }],
    ['2026-11-29', { kind: 'overdue', days: 1 }],
    ['2026-11-30', { kind: 'dueSoon', days: 0 }],
    ['2026-12-30', { kind: 'dueSoon', days: DUE_SOON_DAYS }],
    ['2026-12-31', { kind: 'upToDate' }],
  ])('due %s → %j', (dueOn, expected) => {
    expect(vaccinationStatus(dueOn, now)).toEqual(expected);
  });
});

describe('toSlot', () => {
  it('reads the local day and time back out of an ISO date-time', () => {
    const iso = new Date(2026, 11, 3, 14, 0).toISOString();
    expect(toSlot(iso)).toEqual({ day: '2026-12-03', time: '14:00' });
  });
});
