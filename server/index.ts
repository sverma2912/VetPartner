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

function notFound(what: string): never {
  throw new GraphQLError(`${what} not found`, { extensions: { code: 'NOT_FOUND' } });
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
    },
    Pet: {
      appointments: (pet: PetRow) => appointments.filter((a) => a.petId === pet.id),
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
    return {};
  },
});

const port = Number(process.env.PORT ?? 4000);
createServer(yoga).listen(port, () => {
  console.log(`PawPortal mock API ready at http://localhost:${port}/graphql`);
});
