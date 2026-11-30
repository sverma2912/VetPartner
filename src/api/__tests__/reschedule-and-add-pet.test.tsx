import { act, renderHook, waitFor } from '@testing-library/react-native';
import { HttpResponse } from 'msw';

import { configureApiAuth } from '@/api/client';
import { queryKeys } from '@/api/keys';
import { makeAppointment, pets } from '@/test/fixtures';
import { api, server } from '@/test/msw-server';
import { createTestQueryClient, wrapperFor } from '@/test/render';

import {
  useAddPet,
  useAppointments,
  usePets,
  useRescheduleAppointment,
  type Appointment,
  type PetSummary,
} from '../hooks';

const day = 24 * 60 * 60 * 1000;
const soon = makeAppointment({ id: 'soon', startsAt: new Date(Date.now() + 1 * day).toISOString() });
const later = makeAppointment({ id: 'later', startsAt: new Date(Date.now() + 5 * day).toISOString() });
const newTime = new Date(Date.now() + 9 * day).toISOString();

beforeEach(() => {
  configureApiAuth({ getAccessToken: async () => 'test-token', onUnauthorized: jest.fn() });
  server.use(api.query('Appointments', () => HttpResponse.json({ data: { appointments: [soon, later] } })));
});

async function setupReschedule() {
  const client = createTestQueryClient();
  const view = await renderHook(
    () => ({ list: useAppointments(), reschedule: useRescheduleAppointment() }),
    { wrapper: wrapperFor(client) },
  );
  await waitFor(() => expect(view.result.current.list.isSuccess).toBe(true));
  const ids = () => client.getQueryData<Appointment[]>(queryKeys.appointments.list())?.map((a) => a.id);
  return { view, ids };
}

describe('reschedule', () => {
  it('moves the appointment at once and keeps the list in time order', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      api.mutation('RescheduleAppointment', async () => {
        await held;
        return HttpResponse.json({ data: { rescheduleAppointment: { ...soon, startsAt: newTime } } });
      }),
    );
    const { view, ids } = await setupReschedule();

    await act(async () => view.result.current.reschedule.mutate({ id: 'soon', startsAt: newTime }));

    // "soon" is now the later of the two, before the server has answered.
    await waitFor(() => expect(ids()).toEqual(['later', 'soon']));
    release();
    await waitFor(() => expect(view.result.current.reschedule.isSuccess).toBe(true));
  });

  it('puts it back and exposes the reason when the slot is taken', async () => {
    server.use(
      api.mutation('RescheduleAppointment', () =>
        HttpResponse.json({ errors: [{ message: 'That time is already taken. Choose another.' }] }),
      ),
    );
    const { view, ids } = await setupReschedule();

    await act(async () => view.result.current.reschedule.mutate({ id: 'soon', startsAt: newTime }));

    await waitFor(() => expect(view.result.current.reschedule.isError).toBe(true));
    expect(ids()).toEqual(['soon', 'later']);
    expect(view.result.current.reschedule.error?.message).toContain('already taken');
  });
});

describe('add pet', () => {
  it('shows the new pet straight away, then replaces it with the server copy', async () => {
    const saved: PetSummary = {
      id: 'pet-9',
      name: 'Pepper',
      species: 'CAT',
      breed: 'Ragdoll',
      birthDate: '2022-05-01',
      weightKg: 4.25,
      photoUrl: null,
    };
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let listCalls = 0;
    server.use(
      api.query('Pets', () => {
        listCalls += 1;
        return HttpResponse.json({ data: { pets: listCalls === 1 ? pets : [...pets, saved] } });
      }),
      api.mutation('AddPet', async () => {
        await held;
        return HttpResponse.json({ data: { addPet: saved } });
      }),
    );
    const client = createTestQueryClient();
    const view = await renderHook(() => ({ pets: usePets(), add: useAddPet() }), {
      wrapper: wrapperFor(client),
    });
    await waitFor(() => expect(view.result.current.pets.isSuccess).toBe(true));
    const { id: _id, photoUrl: _photoUrl, ...input } = saved;

    await act(async () => view.result.current.add.mutate(input));

    // Placeholder with a temporary id while the request is in flight.
    await waitFor(() => expect(view.result.current.pets.data?.at(-1)?.id).toMatch(/^temp-/));

    release();
    await waitFor(() => expect(view.result.current.pets.data?.at(-1)?.id).toBe('pet-9'));
  });
});
