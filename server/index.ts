/**
 * Mock GraphQL API for PawPortal. In-memory data, resets on restart.
 * Run with: npm run server
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GraphQLError } from 'graphql';
import { createSchema, createYoga } from 'graphql-yoga';

import { isCheckInOpen } from '../src/lib/check-in';
import { toZonedSlot, zoneAbbreviation, zonedTimeToUtc } from '../src/lib/timezone';

import { handleOidc, oidc } from './oidc-http';
import { isExpoPushToken, registerToken, sendPush, unregisterToken } from './push';

const here = dirname(fileURLToPath(import.meta.url));
const typeDefs = readFileSync(join(here, 'schema.graphql'), 'utf8');

type PetRow = {
  id: string;
  name: string;
  species: string;
  breed: string;
  birthDate: string;
  weightKg: number;
};
type ClinicRow = {
  id: string;
  name: string;
  suburb: string;
  phone: string;
  timeZone: string;
  address: string;
  latitude: number;
  longitude: number;
  openingHours: string;
};
type AppointmentRow = {
  id: string;
  petId: string;
  clinicId: string;
  startsAt: string;
  reason: string;
  notes: string | null;
  status: 'BOOKED' | 'CHECKED_IN' | 'CANCELLED' | 'COMPLETED';
};

/** A date `days` from now at the given hour, as ISO text. */
function inDays(days: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const owner = { id: 'owner-1', name: 'Alex Morgan', email: 'alex@example.com' };

const pets: PetRow[] = [
  { id: 'pet-1', name: 'Biscuit', species: 'DOG', breed: 'Cavoodle', birthDate: '2021-03-14', weightKg: 8.4 },
  { id: 'pet-2', name: 'Miso', species: 'CAT', breed: 'Domestic Shorthair', birthDate: '2019-11-02', weightKg: 4.6 },
  { id: 'pet-3', name: 'Clover', species: 'RABBIT', breed: 'Mini Lop', birthDate: '2023-06-20', weightKg: 1.9 },
];

// Fictional clinics in real suburbs, so distances and time zones are realistic.
const clinics: ClinicRow[] = [
  {
    id: 'clinic-1', name: 'Harbour Road Vet', suburb: 'Newtown', phone: '+61 2 5550 0101',
    timeZone: 'Australia/Sydney', address: '120 King St, Newtown NSW 2042',
    latitude: -33.8975, longitude: 151.1793, openingHours: 'Mon–Fri 8am–7pm, Sat 9am–2pm',
  },
  {
    id: 'clinic-2', name: 'Parkside Animal Hospital', suburb: 'Fitzroy', phone: '+61 3 5550 0102',
    timeZone: 'Australia/Melbourne', address: '45 Brunswick St, Fitzroy VIC 3065',
    latitude: -37.8013, longitude: 144.9787, openingHours: 'Open 24 hours',
  },
  {
    id: 'clinic-3', name: 'Bayview Vet Clinic', suburb: 'Ponsonby', phone: '+64 9 555 0103',
    timeZone: 'Pacific/Auckland', address: '210 Ponsonby Rd, Ponsonby, Auckland 1011',
    latitude: -36.8570, longitude: 174.7457, openingHours: 'Mon–Fri 8am–6pm, Sat 9am–1pm',
  },
  {
    // Perth has no daylight saving, so it's 2–3 hours behind the east coast.
    id: 'clinic-4', name: 'Swan River Vet', suburb: 'Subiaco', phone: '+61 8 5550 0104',
    timeZone: 'Australia/Perth', address: '9 Rokeby Rd, Subiaco WA 6008',
    latitude: -31.9486, longitude: 115.8268, openingHours: 'Mon–Sat 8am–6pm',
  },
];

/** `minutes` from now, rounded up to the next 5 minutes, as UTC ISO text. */
function soon(minutes: number): string {
  const step = 5 * 60_000;
  return new Date(Math.ceil((Date.now() + minutes * 60_000) / step) * step).toISOString();
}

/** `days` from today at `hour`:00 *clinic* time, as UTC ISO text. */
function at(days: number, hour: number, clinicId: string): string {
  const zone = clinics.find((c) => c.id === clinicId)?.timeZone ?? 'Australia/Sydney';
  const base = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const day = toZonedSlot(base.toISOString(), zone).day;
  return zonedTimeToUtc(day, `${String(hour).padStart(2, '0')}:00`, zone).toISOString();
}

const appointments: AppointmentRow[] = [
  // Starts in about 20 minutes, so its check-in window is open: scan Harbour Road Vet's code to try it.
  { id: 'appt-0', petId: 'pet-3', clinicId: 'clinic-1', startsAt: soon(20), reason: 'CHECKUP', notes: null, status: 'BOOKED' },
  { id: 'appt-1', petId: 'pet-1', clinicId: 'clinic-1', startsAt: at(2, 10, 'clinic-1'), reason: 'VACCINATION', notes: 'Annual C5 booster', status: 'BOOKED' },
  // Auckland clinic: shown as NZDT, which is two hours ahead of Sydney.
  { id: 'appt-2', petId: 'pet-2', clinicId: 'clinic-3', startsAt: at(9, 15, 'clinic-3'), reason: 'DENTAL', notes: null, status: 'BOOKED' },
  { id: 'appt-3', petId: 'pet-1', clinicId: 'clinic-1', startsAt: at(-40, 9, 'clinic-1'), reason: 'CHECKUP', notes: 'All clear', status: 'COMPLETED' },
];

// Five years of history, so the history list has several pages to load.
// Deterministic (no Math.random), so every restart serves the same data.
const HISTORY_REASONS = ['CHECKUP', 'VACCINATION', 'DENTAL', 'OTHER'] as const;
for (let i = 0; i < 60; i += 1) {
  appointments.push({
    id: `hist-${i + 1}`,
    petId: `pet-${(i % 3) + 1}`,
    clinicId: `clinic-${(i % 4) + 1}`,
    startsAt: at(-60 - i * 29, 9 + (i % 7), `clinic-${(i % 4) + 1}`),
    reason: HISTORY_REASONS[i % HISTORY_REASONS.length],
    notes: null,
    status: i % 9 === 4 ? 'CANCELLED' : 'COMPLETED',
  });
}
let nextId = 4;

// Checked-in visits stay in Upcoming until they end: the owner is at the clinic now.
const isUpcoming = (a: AppointmentRow) =>
  (a.status === 'BOOKED' || a.status === 'CHECKED_IN') &&
  new Date(a.startsAt).getTime() > Date.now() - 30 * 60_000;

/** Newest first; id breaks ties so the order is total and cursors are unambiguous. */
const newestFirst = (a: AppointmentRow, b: AppointmentRow) =>
  b.startsAt.localeCompare(a.startsAt) || b.id.localeCompare(a.id);

// The cursor is opaque to clients: base64 of the last row's sort key.
const encodeCursor = (a: AppointmentRow) => Buffer.from(`${a.startsAt}|${a.id}`).toString('base64url');
function decodeCursor(cursor: string): { startsAt: string; id: string } {
  const [startsAt, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  if (!startsAt || !id) badInput('Invalid cursor');
  return { startsAt, id };
}
let nextPetId = 4;

type VaccinationRow = {
  id: string;
  petId: string;
  name: string;
  givenOn: string;
  dueOn: string | null;
};

/** An ISO date (no time) `days` from today. */
function dateInDays(days: number): string {
  return inDays(days, 12).slice(0, 10);
}

const vaccinations: VaccinationRow[] = [
  // Biscuit's C5 is due in a few weeks; the pet screen flags it.
  { id: 'vax-1', petId: 'pet-1', name: 'C5', givenOn: dateInDays(-340), dueOn: dateInDays(25) },
  { id: 'vax-2', petId: 'pet-1', name: 'Heartworm (yearly injection)', givenOn: dateInDays(-120), dueOn: dateInDays(245) },
  // Miso's F3 booster is overdue.
  { id: 'vax-3', petId: 'pet-2', name: 'F3', givenOn: dateInDays(-380), dueOn: dateInDays(-15) },
  { id: 'vax-4', petId: 'pet-3', name: 'RHDV2', givenOn: dateInDays(-60), dueOn: dateInDays(305) },
];

/** Uploaded pet photos, in memory like everything else here. */
const photos = new Map<string, { bytes: Buffer; mimeType: string; version: number }>();
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * e.g. "Booked: Biscuit, Thu 3 Dec, 2:00 pm AEDT" → opens that appointment when tapped.
 * The server's own time zone is irrelevant: the time is written in the clinic's zone.
 */
function notifyAppointment(row: AppointmentRow, verb: 'Booked' | 'Moved') {
  const pet = pets.find((p) => p.id === row.petId);
  const clinic = clinics.find((c) => c.id === row.clinicId);
  const zone = clinic?.timeZone ?? 'Australia/Sydney';
  const when = `${new Date(row.startsAt).toLocaleString('en-AU', {
    timeZone: zone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })} ${zoneAbbreviation(row.startsAt, zone)}`;
  sendPush({
    title: `${verb}: ${pet?.name ?? 'Your pet'}, ${when}`,
    body: `${clinic?.name ?? 'Your clinic'}. Tap to see the details.`,
    url: `/appointment/${row.id}`,
  });
}

function notFound(what: string): never {
  throw new GraphQLError(`${what} not found`, { extensions: { code: 'NOT_FOUND' } });
}

function badInput(message: string): never {
  throw new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

const schema = createSchema({
  typeDefs,
  resolvers: {
    Query: {
      me: () => owner,
      pets: () => pets,
      pet: (_: unknown, { id }: { id: string }) => pets.find((p) => p.id === id) ?? null,
      appointments: () =>
        appointments.filter(isUpcoming).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      appointmentHistory: (_: unknown, { first, after }: { first: number; after?: string | null }) => {
        if (first < 1 || first > 50) badInput('first must be between 1 and 50');
        const history = appointments.filter((a) => !isUpcoming(a)).sort(newestFirst);
        let start = 0;
        if (after) {
          // Keyset pagination: continue strictly after the cursor's position in the order.
          const c = decodeCursor(after);
          const cursorRow = { startsAt: c.startsAt, id: c.id } as AppointmentRow;
          start = history.findIndex((a) => newestFirst(cursorRow, a) < 0);
          if (start === -1) start = history.length;
        }
        const nodes = history.slice(start, start + first);
        const hasNextPage = start + first < history.length;
        return {
          nodes,
          pageInfo: { hasNextPage, endCursor: nodes.length ? encodeCursor(nodes[nodes.length - 1]) : null },
        };
      },
      appointment: (_: unknown, { id }: { id: string }) =>
        appointments.find((a) => a.id === id) ?? null,
      clinics: () => clinics,
    },
    Mutation: {
      bookAppointment: (
        _: unknown,
        { input }: { input: Omit<AppointmentRow, 'id' | 'status'> },
      ) => {
        if (!pets.some((p) => p.id === input.petId)) notFound('Pet');
        if (!clinics.some((c) => c.id === input.clinicId)) notFound('Clinic');
        if (new Date(input.startsAt).getTime() <= Date.now()) {
          throw new GraphQLError('Appointment must be in the future', {
            extensions: { code: 'BAD_USER_INPUT' },
          });
        }
        const row: AppointmentRow = {
          id: `appt-${nextId++}`,
          petId: input.petId,
          clinicId: input.clinicId,
          startsAt: input.startsAt,
          reason: input.reason,
          notes: input.notes ?? null,
          status: 'BOOKED',
        };
        appointments.push(row);
        notifyAppointment(row, 'Booked');
        return row;
      },
      cancelAppointment: (_: unknown, { id }: { id: string }) => {
        const row = appointments.find((a) => a.id === id) ?? notFound('Appointment');
        row.status = 'CANCELLED';
        return row;
      },
      rescheduleAppointment: (
        _: unknown,
        { input }: { input: { id: string; startsAt: string } },
      ) => {
        const row = appointments.find((a) => a.id === input.id) ?? notFound('Appointment');
        if (row.status !== 'BOOKED') badInput('Only booked appointments can be moved');
        if (new Date(input.startsAt).getTime() <= Date.now()) {
          badInput('Appointment must be in the future');
        }
        // A slot is taken if another booking at the same clinic starts at the same time.
        const clash = appointments.some(
          (a) =>
            a.id !== row.id &&
            a.status === 'BOOKED' &&
            a.clinicId === row.clinicId &&
            new Date(a.startsAt).getTime() === new Date(input.startsAt).getTime(),
        );
        if (clash) badInput('That time is already taken. Choose another.');
        row.startsAt = input.startsAt;
        notifyAppointment(row, 'Moved');
        return row;
      },
      checkInAppointment: (_: unknown, { id }: { id: string }) => {
        const row = appointments.find((a) => a.id === id) ?? notFound('Appointment');
        if (row.status === 'CHECKED_IN') return row; // scanning twice is harmless
        if (row.status !== 'BOOKED') badInput('Only booked appointments can be checked in');
        if (!isCheckInOpen(row.startsAt)) {
          badInput('Check-in opens an hour before your appointment');
        }
        row.status = 'CHECKED_IN';
        return row;
      },
      registerPushToken: (_: unknown, { token }: { token: string }) => {
        if (!isExpoPushToken(token)) badInput('Not an Expo push token');
        registerToken(token);
        return true;
      },
      unregisterPushToken: (_: unknown, { token }: { token: string }) => {
        unregisterToken(token);
        return true;
      },
      addPet: (_: unknown, { input }: { input: Omit<PetRow, 'id'> }) => {
        if (!input.name.trim()) badInput('Name is required');
        if (input.weightKg <= 0) badInput('Weight must be more than 0');
        const pet: PetRow = { id: `pet-${nextPetId++}`, ...input, name: input.name.trim() };
        pets.push(pet);
        return pet;
      },
      setPetPhoto: (
        _: unknown,
        { input }: { input: { petId: string; imageBase64: string; mimeType: string } },
      ) => {
        const pet = pets.find((p) => p.id === input.petId) ?? notFound('Pet');
        if (!ALLOWED_PHOTO_TYPES.has(input.mimeType)) badInput('Use a JPEG, PNG or WebP image');
        const bytes = Buffer.from(input.imageBase64, 'base64');
        if (bytes.length === 0) badInput('The image is empty');
        if (bytes.length > MAX_PHOTO_BYTES) badInput('The image is too large. Try a smaller one.');
        const previous = photos.get(pet.id);
        photos.set(pet.id, { bytes, mimeType: input.mimeType, version: (previous?.version ?? 0) + 1 });
        return pet;
      },
    },
    Pet: {
      // The origin comes from the request, so the URL works however the app reached
      // the API (localhost, 10.0.2.2 on an Android emulator, a LAN IP on a phone).
      // ?v= changes with every upload, so image caches fetch the new photo.
      photoUrl: (pet: PetRow, _: unknown, context: { origin: string }) => {
        const photo = photos.get(pet.id);
        return photo ? `${context.origin}/photos/${pet.id}?v=${photo.version}` : null;
      },
      appointments: (pet: PetRow) => appointments.filter((a) => a.petId === pet.id),
      vaccinations: (pet: PetRow) =>
        vaccinations
          .filter((v) => v.petId === pet.id)
          .sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999')),
    },
    Appointment: {
      pet: (a: AppointmentRow) => pets.find((p) => p.id === a.petId),
      clinic: (a: AppointmentRow) => clinics.find((c) => c.id === a.clinicId),
    },
  },
});

/** The "Try the demo" button's token. Real sessions use tokens from /oidc. */
const DEMO_TOKEN = 'demo-token';

/**
 * Set ACCEPT_ANY_TOKEN=1 when the app signs in with an outside provider (Auth0,
 * Entra ID...): this mock can't check that provider's tokens, so it accepts any.
 * Never do this in a real API; it would verify the JWT signature and audience.
 */
const ACCEPT_ANY_TOKEN = process.env.ACCEPT_ANY_TOKEN === '1';
if (ACCEPT_ANY_TOKEN) console.warn('[auth] ACCEPT_ANY_TOKEN=1: any bearer token is accepted');

const yoga = createYoga({
  schema,
  // Every operation needs a valid bearer token: one issued by the mock identity
  // provider (and not expired), or the fixed demo token. Anything else gets 401,
  // which is what makes the app refresh its token or sign out.
  context: ({ request }) => {
    if (request.method === 'POST') {
      const token = /^Bearer\s+(\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
      const valid = token && (ACCEPT_ANY_TOKEN || token === DEMO_TOKEN || oidc.validateAccessToken(token));
      if (!valid) {
        throw new GraphQLError(token ? 'Access token is invalid or expired' : 'Missing bearer token', {
          extensions: { code: 'UNAUTHENTICATED', http: { status: 401 } },
        });
      }
    }
    return { origin: new URL(request.url).origin };
  },
});

const port = Number(process.env.PORT ?? 4000);

// /oidc/* is the identity provider, /photos/* serves images, everything else is GraphQL.
const server = createServer(async (req, res) => {
  const origin = `http://${req.headers.host ?? `localhost:${port}`}`;
  try {
    if (await handleOidc(req, res, origin)) return;
  } catch (error) {
    console.error('[oidc] error', error);
    if (!res.headersSent) res.writeHead(500).end();
    return;
  }
  const match = req.method === 'GET' ? /^\/photos\/([\w-]+)/.exec(req.url ?? '') : null;
  if (!match) {
    void yoga(req, res);
    return;
  }
  const photo = photos.get(match[1]);
  if (!photo) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'content-type': photo.mimeType,
    'content-length': photo.bytes.length,
    // Safe to cache for a long time: a new upload gets a new ?v= URL.
    'cache-control': 'public, max-age=31536000, immutable',
  });
  res.end(photo.bytes);
});

server.listen(port, () => {
  console.log(`PawPortal mock API ready at http://localhost:${port}/graphql`);
});
