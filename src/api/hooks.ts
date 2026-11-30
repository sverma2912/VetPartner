/**
 * The hooks screens use. Screens never touch graphql-request or query keys directly.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  AddPetInput,
  BookAppointmentInput,
  ClinicsQuery as ClinicsData,
  RescheduleAppointmentInput,
  SetPetPhotoInput,
} from '@/gql/graphql';

import { gqlRequest } from './client';
import {
  AppointmentHistoryQuery,
  CheckInAppointmentMutation,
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
export type Clinic = ClinicsData['clinics'][number];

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

export const HISTORY_PAGE_SIZE = 20;

/**
 * Past and cancelled appointments, loaded a page at a time.
 *
 * useInfiniteQuery keeps every loaded page in one cache entry. getNextPageParam
 * reads the cursor from the last page; returning undefined means "no more pages",
 * which sets hasNextPage to false. `select` flattens the pages into one list.
 */
export function useAppointmentHistory() {
  return useInfiniteQuery({
    queryKey: queryKeys.appointments.history(),
    queryFn: async ({ pageParam }) =>
      (await gqlRequest(AppointmentHistoryQuery, { first: HISTORY_PAGE_SIZE, after: pageParam }))
        .appointmentHistory,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.pageInfo.hasNextPage ? lastPage.pageInfo.endCursor : undefined,
    select: (data) => data.pages.flatMap((page) => page.nodes),
    // On refresh or invalidation React Query refetches every loaded page, in order,
    // each with the cursor from the freshly fetched page before it, so pages never
    // overlap or skip rows. (maxPages would cap that, but it drops the oldest page,
    // which only works with getPreviousPageParam; this list only pages forwards.)
  });
}

/**
 * Check-in is online-only, like photo upload: queued offline, it would reach the
 * clinic after the owner had already been waiting. networkMode 'always' fails at
 * once instead, and the screen tells them to let reception know.
 */
export function useCheckIn() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.checkIn,
    networkMode: 'always',
    mutationFn: async (id: string) => (await gqlRequest(CheckInAppointmentMutation, { id })).checkInAppointment,
    onSuccess: (appointment) => {
      client.setQueryData<Appointment[]>(queryKeys.appointments.list(), (old) =>
        old?.map((a) => (a.id === appointment.id ? appointment : a)),
      );
      client.setQueryData(queryKeys.appointments.detail(appointment.id), appointment);
      void client.invalidateQueries({ queryKey: queryKeys.appointments.all });
    },
  });
}
