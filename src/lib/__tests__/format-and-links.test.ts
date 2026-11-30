import { groupAppointments, toAppointmentRows } from '@/lib/appointment-rows';
import {
  consumePendingLink,
  rememberIncomingLink,
  setSignedInForLinks,
  toAppPath,
} from '@/auth/pending-link';
import { makeAppointment } from '@/test/fixtures';

import { formatAge } from '../format';

describe('formatAge', () => {
  const now = new Date(2026, 10, 30);
  it.each([
    ['2026-06-20', '5 mo'],
    ['2023-11-30', '3 yr'],
    ['2021-03-14', '5 yr 8 mo'],
  ])('born %s is %s', (birthDate, expected) => {
    expect(formatAge(birthDate, now)).toBe(expected);
  });
});

describe('deep links while signed out', () => {
  afterEach(() => setSignedInForLinks(false));

  it('normalises scheme URLs to app paths', () => {
    expect(toAppPath('pawportal://appointment/appt-1')).toBe('/appointment/appt-1');
    expect(toAppPath('/pet/pet-2')).toBe('/pet/pet-2');
  });

  it('remembers a link that arrives before sign-in, once', () => {
    setSignedInForLinks(false);
    rememberIncomingLink('pawportal://appointment/appt-1');
    expect(consumePendingLink()).toBe('/appointment/appt-1');
    expect(consumePendingLink()).toBeNull();
  });

  it('ignores links while signed in, and auth callback links', () => {
    setSignedInForLinks(true);
    rememberIncomingLink('/pet/pet-1');
    expect(consumePendingLink()).toBeNull();

    setSignedInForLinks(false);
    rememberIncomingLink('pawportal://auth/callback?code=abc');
    expect(consumePendingLink()).toBeNull();
  });
});

describe('groupAppointments', () => {
  it('splits upcoming bookings from history', () => {
    const now = Date.now();
    const upcoming = makeAppointment({ id: 'a' });
    const cancelled = makeAppointment({ id: 'b', status: 'CANCELLED' });
    const past = makeAppointment({ id: 'c', startsAt: new Date(now - 1000).toISOString() });
    const result = groupAppointments([upcoming, cancelled, past], now);
    expect(result.upcoming.map((a) => a.id)).toEqual(['a']);
    expect(result.past.map((a) => a.id)).toEqual(['c', 'b']);
  });
});

describe('toAppointmentRows', () => {
  it('flattens sections into typed rows for FlashList, skipping empty sections', () => {
    const rows = toAppointmentRows([makeAppointment({ id: 'a' })]);
    expect(rows.map((r) => r.type)).toEqual(['header', 'appointment']);
    expect(rows[0]).toMatchObject({ title: 'Upcoming' });
  });
});
