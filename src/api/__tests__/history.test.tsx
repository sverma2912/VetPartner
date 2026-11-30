import { act, renderHook, waitFor } from '@testing-library/react-native';
import { HttpResponse } from 'msw';

import { configureApiAuth } from '@/api/client';
import { toAppointmentRows } from '@/lib/appointment-rows';
import { makeAppointment } from '@/test/fixtures';
import { api, server } from '@/test/msw-server';
import { createTestQueryClient, wrapperFor } from '@/test/render';

import { HISTORY_PAGE_SIZE, useAppointmentHistory } from '../hooks';

const day = 24 * 60 * 60 * 1000;
// 45 past visits, newest first: 3 pages at 20 per page.
const allHistory = Array.from({ length: 45 }, (_, i) =>
  makeAppointment({
    id: `h${i}`,
    status: 'COMPLETED',
    startsAt: new Date(Date.now() - (i + 1) * day).toISOString(),
  }),
);

beforeEach(() => {
  configureApiAuth({ getAccessToken: async () => 'test-token', onUnauthorized: jest.fn() });
});

describe('useAppointmentHistory', () => {
  it('follows the cursor page by page and stops at the end', async () => {
    const afters: (string | null)[] = [];
    server.use(
      api.query('AppointmentHistory', ({ variables }) => {
        const after = (variables.after as string | null) ?? null;
        afters.push(after);
        const start = after ? Number(after) : 0;
        const nodes = allHistory.slice(start, start + (variables.first as number));
        const end = start + nodes.length;
        return HttpResponse.json({
          data: {
            appointmentHistory: {
              nodes,
              pageInfo: { hasNextPage: end < allHistory.length, endCursor: String(end) },
            },
          },
        });
      }),
    );
    const client = createTestQueryClient();
    const { result } = await renderHook(() => useAppointmentHistory(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.data).toHaveLength(HISTORY_PAGE_SIZE));
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => void (await result.current.fetchNextPage()));
    await act(async () => void (await result.current.fetchNextPage()));

    await waitFor(() => expect(result.current.data).toHaveLength(45));
    expect(result.current.hasNextPage).toBe(false);
    // Each request continued from where the previous page ended.
    expect(afters).toEqual([null, '20', '40']);
    // Pages joined in order, with no gaps or repeats.
    expect(result.current.data?.map((a) => a.id)).toEqual(allHistory.map((a) => a.id));
  });
});

describe('toAppointmentRows with history', () => {
  it('moves a just-cancelled booking into History at once, and never shows it twice', () => {
    const upcoming = makeAppointment({ id: 'up' });
    const justCancelled = makeAppointment({ id: 'gone', status: 'CANCELLED' });
    const older = makeAppointment({ id: 'old', status: 'COMPLETED', startsAt: new Date(Date.now() - day).toISOString() });

    // Before history refetches: the cancelled one is only in the upcoming query's cache.
    const before = toAppointmentRows([upcoming, justCancelled], [older]);
    expect(before.map((r) => r.key)).toEqual(['header-Upcoming', 'up', 'header-History', 'gone', 'old']);

    // After: it's in both caches, but listed once.
    const after = toAppointmentRows([upcoming, justCancelled], [justCancelled, older]);
    expect(after.filter((r) => r.key === 'gone')).toHaveLength(1);
  });
});
