import {
  deviceMatchesZone,
  offsetMinutes,
  toZonedSlot,
  wallTimeIn,
  zoneAbbreviation,
  zonedTimeToUtc,
} from '../timezone';

const SYD = 'Australia/Sydney';
const AKL = 'Pacific/Auckland';
const PER = 'Australia/Perth';

describe('zonedTimeToUtc', () => {
  it.each([
    // Summer: Sydney is UTC+11 (AEDT), Auckland UTC+13 (NZDT), Perth UTC+8 (no DST).
    ['2026-12-03', '14:00', SYD, '2026-12-03T03:00:00.000Z'],
    ['2026-12-03', '14:00', AKL, '2026-12-03T01:00:00.000Z'],
    ['2026-12-03', '14:00', PER, '2026-12-03T06:00:00.000Z'],
    // Winter: Sydney UTC+10 (AEST), Auckland UTC+12 (NZST).
    ['2026-07-01', '09:00', SYD, '2026-06-30T23:00:00.000Z'],
    ['2026-07-01', '09:00', AKL, '2026-06-30T21:00:00.000Z'],
  ])('%s %s in %s is %s', (day, time, zone, expected) => {
    expect(zonedTimeToUtc(day, time, zone).toISOString()).toBe(expected);
  });

  it('handles the day clocks go back (Sydney, 5 Apr 2026, 3:00 → 2:00)', () => {
    // 10:00 that morning is after the change, so it's AEST (+10).
    expect(zonedTimeToUtc('2026-04-05', '10:00', SYD).toISOString()).toBe('2026-04-05T00:00:00.000Z');
  });

  it('moves a time skipped by clocks going forward to just after the jump', () => {
    // Sydney, 4 Oct 2026: 2:00 → 3:00, so 2:30 doesn't exist; it becomes 3:30 AEDT.
    const result = zonedTimeToUtc('2026-10-04', '02:30', SYD);
    expect(toZonedSlot(result.toISOString(), SYD)).toEqual({ day: '2026-10-04', time: '03:30' });
  });

  it('round-trips with toZonedSlot', () => {
    for (const zone of [SYD, AKL, PER]) {
      const iso = zonedTimeToUtc('2026-12-24', '16:00', zone).toISOString();
      expect(toZonedSlot(iso, zone)).toEqual({ day: '2026-12-24', time: '16:00' });
    }
  });
});

describe('offsets and names', () => {
  const summer = '2026-12-03T01:00:00.000Z';

  it('knows each zone’s offset at a given instant', () => {
    expect(offsetMinutes(new Date(summer), SYD)).toBe(11 * 60);
    expect(offsetMinutes(new Date(summer), AKL)).toBe(13 * 60);
  });

  it('gives short names people recognise', () => {
    expect(zoneAbbreviation(summer, SYD)).toBe('AEDT');
    expect(zoneAbbreviation(summer, AKL)).toBe('NZDT');
    expect(zoneAbbreviation(summer, PER)).toBe('AWST');
  });

  it('reads the wall clock in a zone', () => {
    expect(wallTimeIn(new Date(summer), AKL)).toEqual({ year: 2026, month: 12, day: 3, hour: 14, minute: 0 });
  });

  it('compares with the device’s own zone', () => {
    const deviceOffset = -new Date(summer).getTimezoneOffset();
    expect(deviceMatchesZone(summer, SYD)).toBe(deviceOffset === 11 * 60);
  });
});
