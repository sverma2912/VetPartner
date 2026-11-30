import { bookingSchema, makeBookingSchema, toBookingInput, toStartsAt, upcomingDays } from '../schema';

const tomorrow = upcomingDays(1)[0].value;

const valid = {
  petId: 'pet-1',
  clinicId: 'clinic-1',
  reason: 'CHECKUP' as const,
  day: tomorrow,
  time: '10:00',
  notes: '',
};

describe('bookingSchema', () => {
  it('accepts a complete booking', () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
  });

  it('reports each missing field by name', () => {
    const result = bookingSchema.safeParse({ ...valid, petId: '', clinicId: '', day: '', time: '' });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(['petId', 'clinicId', 'day', 'time']));
  });

  it('rejects a time in the past and puts the error on the time field', () => {
    const result = bookingSchema.safeParse({ ...valid, day: '2020-01-01' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ['time'], message: 'Choose a time in the future' });
  });

  it('limits notes to 280 characters', () => {
    expect(bookingSchema.safeParse({ ...valid, notes: 'x'.repeat(281) }).success).toBe(false);
  });
});

describe('toBookingInput', () => {
  it('turns local day and time into an ISO date and empty notes into null', () => {
    const input = toBookingInput(valid);
    expect(input.startsAt).toBe(toStartsAt(tomorrow, '10:00').toISOString());
    expect(input.notes).toBeNull();
  });
});

describe('upcomingDays', () => {
  it('skips Sundays', () => {
    const saturday = new Date(2026, 11, 5); // Sat 5 Dec 2026
    const days = upcomingDays(2, saturday).map((d) => d.value);
    expect(days).toEqual(['2026-12-07', '2026-12-08']);
  });
});

describe('clinic time zones', () => {
  it('books the chosen time at the clinic, not on the phone', () => {
    const values = { ...valid, day: '2099-12-03', time: '14:00' };
    // 2 pm in Auckland (NZDT, UTC+13) and in Perth (AWST, UTC+8) are different instants.
    expect(toBookingInput(values, 'Pacific/Auckland').startsAt).toBe('2099-12-03T01:00:00.000Z');
    expect(toBookingInput(values, 'Australia/Perth').startsAt).toBe('2099-12-03T06:00:00.000Z');
  });

  it('checks "in the future" at the clinic', () => {
    // Today's date at whichever clinic is furthest ahead, at 00:00, has already passed there.
    const aklToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(new Date());
    const schema = makeBookingSchema(() => 'Pacific/Auckland');
    const result = schema.safeParse({ ...valid, day: aklToday, time: '00:00' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Choose a time in the future');
  });
});
