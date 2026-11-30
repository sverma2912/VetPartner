import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';

import { createQueryClient } from '@/api/query-client';

/** A fresh client per test, with retries off so failures show up at once. */
export function createTestQueryClient(): QueryClient {
  const client = createQueryClient();
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retry: false, gcTime: Infinity },
    // gcTime Infinity: no garbage-collection timers left running after a test ends.
    mutations: { retry: false, gcTime: Infinity },
  });
  return client;
}

export function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
