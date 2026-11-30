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
type ClinicRow = { id: string; name: string; suburb: string; phone: string };
type AppointmentRow = {
  id: string;
  petId: string;
  clinicId: string;
  startsAt: string;
  reason: string;
  notes: string | null;
  status: 'BOOKED' | 'CANCELLED' | 'COMPLETED';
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

const clinics: ClinicRow[] = [
  { id: 'clinic-1', name: 'Harbour Road Vet', suburb: 'Newtown', phone: '+61 2 5550 0101' },
  { id: 'clinic-2', name: 'Parkside Animal Hospital', suburb: 'Fitzroy', phone: '+61 3 5550 0102' },
  { id: 'clinic-3', name: 'Bayview Vet Clinic', suburb: 'Ponsonby', phone: '+64 9 555 0103' },
];

const appointments: AppointmentRow[] = [
  { id: 'appt-1', petId: 'pet-1', clinicId: 'clinic-1', startsAt: inDays(2, 10), reason: 'VACCINATION', notes: 'Annual C5 booster', status: 'BOOKED' },
  { id: 'appt-2', petId: 'pet-2', clinicId: 'clinic-2', startsAt: inDays(9, 15), reason: 'DENTAL', notes: null, status: 'BOOKED' },
  { id: 'appt-3', petId: 'pet-1', clinicId: 'clinic-1', startsAt: inDays(-40, 9), reason: 'CHECKUP', notes: 'All clear', status: 'COMPLETED' },
];
let nextId = 4;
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
      appointments: () => [...appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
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
        return row;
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

const yoga = createYoga({
  schema,
  // Every operation needs a bearer token. Any non-empty token is accepted:
  // this is a demo API, it does not validate the token.
  context: ({ request }) => {
    const auth = request.headers.get('authorization') ?? '';
    if (request.method === 'POST' && !/^Bearer\s+\S+/.test(auth)) {
      throw new GraphQLError('Missing bearer token', {
        extensions: { code: 'UNAUTHENTICATED', http: { status: 401 } },
      });
    }
    return { origin: new URL(request.url).origin };
  },
});

const port = Number(process.env.PORT ?? 4000);

// Photos are plain HTTP GETs next to the GraphQL endpoint; everything else goes to Yoga.
const server = createServer((req, res) => {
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
