import type { Appointment } from '@/api/hooks';

const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export const pets = [
  { id: 'pet-1', name: 'Biscuit', species: 'DOG' as const, breed: 'Cavoodle', birthDate: '2021-03-14', weightKg: 8.4, photoUrl: null },
  { id: 'pet-2', name: 'Miso', species: 'CAT' as const, breed: 'Domestic Shorthair', birthDate: '2019-11-02', weightKg: 4.6, photoUrl: null },
];

export const clinics = [
  {
    id: 'clinic-1',
    name: 'Harbour Road Vet',
    suburb: 'Newtown',
    phone: '+61 2 5550 0101',
    timeZone: 'Australia/Sydney',
    address: '120 King St, Newtown NSW 2042',
    latitude: -33.8975,
    longitude: 151.1793,
    openingHours: 'Mon–Fri 8am–7pm, Sat 9am–2pm',
  },
];

export function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'appt-1',
    startsAt: inDays(2),
    reason: 'VACCINATION',
    notes: null,
    status: 'BOOKED',
    pet: { id: 'pet-1', name: 'Biscuit', species: 'DOG' },
    clinic: clinics[0],
    ...overrides,
  };
}
