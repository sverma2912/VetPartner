/**
 * Mutation defaults with optimistic updates.
 *
 * The optimistic pattern, in order:
 *   onMutate   cancel in-flight queries, snapshot the cache, write the expected result
 *   onError    put the snapshot back
 *   onSettled  invalidate, so the server's answer replaces our guess
 *
 * While offline, onMutate still runs (the UI updates at once) and the request
 * itself waits in a queue until the connection returns.
 */
import type { QueryClient } from '@tanstack/react-query';

import type {
  AddPetInput,
  AddPetMutation as AddPetData,
  AppointmentFieldsFragment,
  BookAppointmentInput,
  ClinicsQuery as ClinicsData,
  PetsQuery as PetsData,
  RescheduleAppointmentInput,
} from '@/gql/graphql';

import { gqlRequest } from './client';
import {
  AddPetMutation,
  BookAppointmentMutation,
  CancelAppointmentMutation,
  RescheduleAppointmentMutation,
} from './documents';
import { mutationKeys, queryKeys } from './keys';

export type Appointment = AppointmentFieldsFragment;
export type PetSummary = PetsData['pets'][number];

type Snapshot = { previousList: Appointment[] | undefined };
type DetailSnapshot = Snapshot & { previousDetail: Appointment | null | undefined };

const byStart = (a: Appointment, b: Appointment) => a.startsAt.localeCompare(b.startsAt);

export const TEMP_ID_PREFIX = 'temp-';
export const isPendingSync = (appointment: Pick<Appointment, 'id'>) =>
  appointment.id.startsWith(TEMP_ID_PREFIX);

function invalidateAppointmentData(client: QueryClient) {
  // Pet details embed appointments, so they are refreshed too.
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.appointments.all }),
    client.invalidateQueries({ queryKey: queryKeys.pets.all }),
  ]);
}

export function registerMutationDefaults(client: QueryClient) {
  const listKey = queryKeys.appointments.list();

  client.setMutationDefaults<Appointment, Error, RescheduleAppointmentInput, DetailSnapshot>(
    mutationKeys.rescheduleAppointment,
    {
      mutationFn: async (input) =>
        (await gqlRequest(RescheduleAppointmentMutation, { input })).rescheduleAppointment,
      onMutate: async ({ id, startsAt }) => {
        await client.cancelQueries({ queryKey: queryKeys.appointments.all });
        const detailKey = queryKeys.appointments.detail(id);
        const previousList = client.getQueryData<Appointment[]>(listKey);
        const previousDetail = client.getQueryData<Appointment | null>(detailKey);

        // The list is sorted by time, so a moved appointment may change position.
        client.setQueryData<Appointment[]>(listKey, (old) =>
          old?.map((a) => (a.id === id ? { ...a, startsAt } : a)).sort(byStart),
        );
        client.setQueryData<Appointment | null>(detailKey, (old) => (old ? { ...old, startsAt } : old));
        return { previousList, previousDetail };
      },
      onError: (_error, { id }, snapshot) => {
        // Both cached copies changed, so both are restored.
        if (snapshot?.previousList) client.setQueryData(listKey, snapshot.previousList);
        if (snapshot?.previousDetail) {
          client.setQueryData(queryKeys.appointments.detail(id), snapshot.previousDetail);
        }
      },
      onSettled: () => invalidateAppointmentData(client),
    },
  );

  client.setMutationDefaults<AddPetData['addPet'], Error, AddPetInput, { previousPets?: PetSummary[] }>(
    mutationKeys.addPet,
    {
      mutationFn: async (input) => (await gqlRequest(AddPetMutation, { input })).addPet,
      onMutate: async (input) => {
        const petsKey = queryKeys.pets.list();
        await client.cancelQueries({ queryKey: petsKey });
        const previousPets = client.getQueryData<PetSummary[]>(petsKey);
        client.setQueryData<PetSummary[]>(petsKey, (old) => [
          ...(old ?? []),
          { ...input, id: `${TEMP_ID_PREFIX}${Date.now()}`, photoUrl: null },
        ]);
        return { previousPets };
      },
      onError: (_error, _input, snapshot) => {
        if (snapshot?.previousPets) client.setQueryData(queryKeys.pets.list(), snapshot.previousPets);
      },
      onSettled: () => client.invalidateQueries({ queryKey: queryKeys.pets.all }),
    },
  );

  client.setMutationDefaults<Appointment, Error, string, Snapshot>(mutationKeys.cancelAppointment, {
    mutationFn: async (id) => (await gqlRequest(CancelAppointmentMutation, { id })).cancelAppointment,
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: queryKeys.appointments.all });
      const previousList = client.getQueryData<Appointment[]>(listKey);
      const cancel = (a: Appointment): Appointment => ({ ...a, status: 'CANCELLED' });

      client.setQueryData<Appointment[]>(listKey, (old) =>
        old?.map((a) => (a.id === id ? cancel(a) : a)),
      );
      client.setQueryData<Appointment | null>(queryKeys.appointments.detail(id), (old) =>
        old ? cancel(old) : old,
      );
      return { previousList };
    },
    onError: (_error, _id, snapshot) => {
      if (snapshot?.previousList) client.setQueryData(listKey, snapshot.previousList);
    },
    onSettled: () => invalidateAppointmentData(client),
  });

  client.setMutationDefaults<Appointment, Error, BookAppointmentInput, Snapshot>(
    mutationKeys.bookAppointment,
    {
      mutationFn: async (input) =>
        (await gqlRequest(BookAppointmentMutation, { input })).bookAppointment,
      onMutate: async (input) => {
        await client.cancelQueries({ queryKey: queryKeys.appointments.all });
        const previousList = client.getQueryData<Appointment[]>(listKey);

        // Build a placeholder from data already in the cache.
        const pet = client
          .getQueryData<PetsData['pets']>(queryKeys.pets.list())
          ?.find((p) => p.id === input.petId);
        const clinic = client
          .getQueryData<ClinicsData['clinics']>(queryKeys.clinics)
          ?.find((c) => c.id === input.clinicId);

        if (pet && clinic) {
          const placeholder: Appointment = {
            id: `${TEMP_ID_PREFIX}${Date.now()}`,
            startsAt: input.startsAt,
            reason: input.reason,
            notes: input.notes ?? null,
            status: 'BOOKED',
            pet: { id: pet.id, name: pet.name, species: pet.species },
            clinic,
          };
          client.setQueryData<Appointment[]>(listKey, (old) =>
            [...(old ?? []), placeholder].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
          );
        }
        return { previousList };
      },
      onError: (_error, _input, snapshot) => {
        if (snapshot?.previousList) client.setQueryData(listKey, snapshot.previousList);
      },
      onSettled: () => invalidateAppointmentData(client),
    },
  );
}
