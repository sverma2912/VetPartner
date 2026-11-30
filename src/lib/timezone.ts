/**
 * Time-zone helpers built on Intl, with no dependencies, so the mock server can
 * use them too.
 *
 * The rule: an appointment happens at the clinic, so its time is chosen and shown
 * in the clinic's time zone. Someone in Sydney booking "2:00 pm" at an Auckland
 * clinic means 2 pm in Auckland, and the app says "NZDT" so nobody is surprised.
 *
 * Stored times stay in UTC (ISO strings). Only input and display use the zone.
 */

type WallTime = { year: number; month: number; day: number; hour: number; minute: number };

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    partsFormatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The calendar date and clock time that `date` shows in `timeZone`. */
export function wallTimeIn(date: Date, timeZone: string): WallTime {
  const parts = Object.fromEntries(
    partsFormatter(timeZone)
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  );
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, minute: parts.minute };
}

/** Minutes the zone is ahead of UTC at that instant (e.g. +660 for AEDT, +780 for NZDT). */
export function offsetMinutes(date: Date, timeZone: string): number {
  const w = wallTimeIn(date, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  return Math.round((asUtc - Math.floor(date.getTime() / 60_000) * 60_000) / 60_000);
}

/**
 * The UTC instant for a wall-clock time in a zone: "2026-12-03", "14:00",
 * "Pacific/Auckland" → 2026-12-03T01:00:00.000Z.
 *
 * Guess with the offset at the naive time, then correct once with the offset at
 * the result; that second step is what handles daylight-saving changes. A time
 * skipped by a clock change (e.g. 2:30 am when clocks jump to 3:00) moves forward
 * by the size of the jump, which is what people expect.
 */
export function zonedTimeToUtc(day: string, time: string, timeZone: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const naive = Date.UTC(year, month - 1, date, hour, minute);
  const first = naive - offsetMinutes(new Date(naive), timeZone) * 60_000;
  const second = naive - offsetMinutes(new Date(first), timeZone) * 60_000;
  return new Date(second);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" and "HH:mm" for an instant, as seen in a zone (the reverse of zonedTimeToUtc). */
export function toZonedSlot(iso: string, timeZone: string): { day: string; time: string } {
  const w = wallTimeIn(new Date(iso), timeZone);
  return { day: `${w.year}-${pad(w.month)}-${pad(w.day)}`, time: `${pad(w.hour)}:${pad(w.minute)}` };
}

/** Short zone name at that instant, e.g. "AEDT", "NZDT", "AWST". */
export function zoneAbbreviation(iso: string, timeZone: string): string {
  return (
    new Intl.DateTimeFormat('en-AU', { timeZone, timeZoneName: 'short' })
      .formatToParts(new Date(iso))
      .find((p) => p.type === 'timeZoneName')?.value ?? timeZone
  );
}

/** True when the device shows the same clock time as the zone at that instant. */
export function deviceMatchesZone(iso: string, timeZone: string): boolean {
  const date = new Date(iso);
  return offsetMinutes(date, timeZone) === -date.getTimezoneOffset();
}
