/**
 * The hooks screens use. Screens never touch graphql-request or query keys directly.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  AddPetInput,
  BookAppointmentInput,
  RescheduleAppointmentInput,
  SetPetPhotoInput,
} from '@/gql/graphql';

import { gqlRequest } from './client';
import {
  AppointmentQuery,
  AppointmentsQuery,
  ClinicsQuery,
  MeQuery,
  PetQuery,
  PetsQuery,
  SetPetPhotoMutation,
} from './documents';
import { mutationKeys, queryKeys } from './keys';
import type { Appointment, PetSummary } from './mutations';

export type { Appointment, PetSummary } from './mutations';

const ONE_HOUR = 60 * 60 * 1000;

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => (await gqlRequest(MeQuery)).me,
    staleTime: ONE_HOUR,
  });
}

export function usePets() {
  return useQuery({
    queryKey: queryKeys.pets.list(),
    queryFn: async () => (await gqlRequest(PetsQuery)).pets,
  });
}

export function usePet(id: string) {
  return useQuery({
    queryKey: queryKeys.pets.detail(id),
    queryFn: async () => (await gqlRequest(PetQuery, { id })).pet,
    enabled: Boolean(id),
  });
}

export function useAppointments() {
  return useQuery({
    queryKey: queryKeys.appointments.list(),
    queryFn: async () => (await gqlRequest(AppointmentsQuery)).appointments,
  });
}

export function useAppointment(id: string) {
  const client = useQueryClient();
  const listKey = queryKeys.appointments.list();
  return useQuery({
    queryKey: queryKeys.appointments.detail(id),
    queryFn: async () => (await gqlRequest(AppointmentQuery, { id })).appointment,
    enabled: Boolean(id),
    // Seed the detail from the list cache: the screen opens with data already shown,
    // and refetches in the background only if that data is stale.
    initialData: () => client.getQueryData<Appointment[]>(listKey)?.find((a) => a.id === id),
    initialDataUpdatedAt: () => client.getQueryState(listKey)?.dataUpdatedAt,
  });
}

export function useClinics() {
  return useQuery({
    queryKey: queryKeys.clinics,
    queryFn: async () => (await gqlRequest(ClinicsQuery)).clinics,
    // Clinics rarely change, so keep them fresh for longer.
    staleTime: ONE_HOUR,
  });
}

/** mutationFn and optimistic handlers come from the defaults in mutations.ts. */
export function useCancelAppointment() {
  return useMutation<Appointment, Error, string>({
    mutationKey: mutationKeys.cancelAppointment,
  });
}

export function useBookAppointment() {
  return useMutation<Appointment, Error, BookAppointmentInput>({
    mutationKey: mutationKeys.bookAppointment,
  });
}

export function useRescheduleAppointment() {
  return useMutation<Appointment, Error, RescheduleAppointmentInput>({
    mutationKey: mutationKeys.rescheduleAppointment,
  });
}

export function useAddPet() {
  return useMutation<PetSummary, Error, AddPetInput>({
    mutationKey: mutationKeys.addPet,
  });
}

/**
 * Uploading a photo is online-only on purpose. A queued offline mutation is saved
 * to AsyncStorage with its variables, and a photo's base64 is far too big to keep
 * there. networkMode 'always' means it never pauses: offline, it fails at once and
 * the screen says why.
 */
export function useSetPetPhoto() {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: SetPetPhotoInput) =>
      (await gqlRequest(SetPetPhotoMutation, { input })).setPetPhoto,
    onSuccess: ({ id, photoUrl }) => {
      // Show the new photo everywhere at once, without waiting for refetches.
      client.setQueryData<PetSummary[]>(queryKeys.pets.list(), (old) =>
        old?.map((p) => (p.id === id ? { ...p, photoUrl } : p)),
      );
      client.setQueryData<{ photoUrl: string | null } | null>(queryKeys.pets.detail(id), (old) =>
        old ? { ...old, photoUrl } : old,
      );
    },
  });
}
