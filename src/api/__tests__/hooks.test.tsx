/**
 * Data-layer tests: real hooks, real React Query, real graphql-request.
 * Only the network is fake (MSW).
 */
import { onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { HttpResponse } from 'msw';

import { configureApiAuth } from '@/api/client';
import { queryKeys } from '@/api/keys';
import { api, server } from '@/test/msw-server';
import { createTestQueryClient, wrapperFor } from '@/test/render';

import { useAppointments, useCancelAppointment, usePets, type Appointment } from '../hooks';

beforeEach(() => {
  configureApiAuth({ getAccessToken: async () => 'test-token', onUnauthorized: jest.fn() });
});

describe('queries', () => {
  it('loads pets through GraphQL and sends the bearer token', async () => {
    let authHeader: string | null = null;
    server.use(
      api.query('Pets', ({ request }) => {
        authHeader = request.headers.get('authorization');
        return HttpResponse.json({ data: { pets: [] } });
      }),
    );
    const client = createTestQueryClient();
    const { result } = await renderHook(() => usePets(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(authHeader).toBe('Bearer test-token');
  });

  it('serves cached data without a new request while it is fresh', async () => {
    const calls = jest.fn();
    server.use(
      api.query('Pets', () => {
        calls();
        return HttpResponse.json({ data: { pets: [] } });
      }),
    );
    const client = createTestQueryClient();
    const first = await renderHook(() => usePets(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));

    const second = await renderHook(() => usePets(), { wrapper: wrapperFor(client) });
    expect(second.result.current.data).toEqual([]);
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it('reports a 401 to the auth layer', async () => {
    const onUnauthorized = jest.fn();
    configureApiAuth({ getAccessToken: async () => 'expired', onUnauthorized });
    server.use(api.query('Pets', () => HttpResponse.json({ errors: [{ message: 'no' }] }, { status: 401 })));
    const client = createTestQueryClient();
    const { result } = await renderHook(() => usePets(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(onUnauthorized).toHaveBeenCalled();
  });
});

describe('optimistic cancel', () => {
  async function setup() {
    const client = createTestQueryClient();
    const view = await renderHook(
      () => ({ list: useAppointments(), cancel: useCancelAppointment() }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => expect(view.result.current.list.isSuccess).toBe(true));
    const statusOf = () =>
      client.getQueryData<Appointment[]>(queryKeys.appointments.list())?.[0].status;
    return { client, view, statusOf };
  }

  it('marks the appointment cancelled before the server answers', async () => {
    // Hold the server's answer until the assertions are done.
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      api.mutation('CancelAppointment', async () => {
        await held;
        return HttpResponse.json({ errors: [{ message: 'released at end of test' }] });
      }),
    );
    const { view, statusOf } = await setup();

    await act(async () => view.result.current.cancel.mutate('appt-1'));

    await waitFor(() => expect(statusOf()).toBe('CANCELLED'));
    expect(view.result.current.cancel.isPending).toBe(true);

    release();
    await waitFor(() => expect(view.result.current.cancel.isPending).toBe(false));
  });

  it('rolls back when the server refuses', async () => {
    server.use(
      api.mutation('CancelAppointment', () =>
        HttpResponse.json({ errors: [{ message: 'Too late to cancel' }] }),
      ),
      // The refetch after the failure returns the real, unchanged state.
    );
    const { view, statusOf } = await setup();

    await act(async () => view.result.current.cancel.mutate('appt-1'));

    await waitFor(() => expect(view.result.current.cancel.isError).toBe(true));
    expect(statusOf()).toBe('BOOKED');
  });

  it('queues the change while offline and sends it on reconnect', async () => {
    const sent = jest.fn();
    server.use(
      api.mutation('CancelAppointment', ({ variables }) => {
        sent(variables.id);
        return HttpResponse.json({
          data: {
            cancelAppointment: {
              id: variables.id,
              startsAt: new Date(Date.now() + 86_400_000).toISOString(),
              reason: 'VACCINATION',
              notes: null,
              status: 'CANCELLED',
              pet: { id: 'pet-1', name: 'Biscuit', species: 'DOG' },
              clinic: { id: 'clinic-1', name: 'Harbour Road Vet', suburb: 'Newtown', phone: '' },
            },
          },
        });
      }),
    );
    const { view, statusOf } = await setup();

    act(() => onlineManager.setOnline(false));
    await act(async () => view.result.current.cancel.mutate('appt-1'));

    // The screen updates at once, but nothing has been sent.
    await waitFor(() => expect(statusOf()).toBe('CANCELLED'));
    expect(view.result.current.cancel.isPaused).toBe(true);
    expect(sent).not.toHaveBeenCalled();

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(view.result.current.cancel.isSuccess).toBe(true));
    expect(sent).toHaveBeenCalledWith('appt-1');
  });
});
