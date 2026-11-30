/**
 * React Query setup, including everything needed for offline use:
 *
 * 1. The cache is persisted to AsyncStorage, so data is on screen at once after
 *    a restart, even with no connection.
 * 2. onlineManager is wired to NetInfo. While offline, queries pause instead of
 *    failing, and mutations are queued ("paused").
 * 3. Mutation defaults are registered by key (see mutations.ts), so a queued
 *    mutation restored from storage still knows which function to run.
 * 4. When the cache is restored (and whenever we come back online) paused
 *    mutations are resumed, then queries are refetched.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import {
  focusManager,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { reportError } from '@/monitoring/sentry';

import { registerMutationDefaults } from './mutations';

const ONE_DAY = 24 * 60 * 60 * 1000;

export const CACHE_STORAGE_KEY = 'pawportal-query-cache';

export function createQueryClient() {
  const client = new QueryClient({
    // One place to report every failed request, with the key that failed.
    queryCache: new QueryCache({
      onError: (error, query) => reportError(error, { queryKey: query.queryKey }),
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) =>
        reportError(error, { mutationKey: mutation.options.mutationKey }),
    }),
    defaultOptions: {
      queries: {
        // Data is "fresh" for 30s: revisiting a screen inside that window makes no request.
        staleTime: 30_000,
        // Must be at least as long as the persister's maxAge, or restored data is thrown away.
        gcTime: ONE_DAY,
        retry: 1,
      },
    },
  });
  registerMutationDefaults(client);
  return client;
}

export const queryClient = createQueryClient();

export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: CACHE_STORAGE_KEY,
  throttleTime: 1000,
});

export const persistOptions = { persister, maxAge: ONE_DAY, buster: 'v1' };

/** Call once at startup. Returns a cleanup function. */
export function setupOnlineAndFocusManagers() {
  // On web React Query already listens to the browser's online/offline and focus events.
  if (Platform.OS === 'web') return () => {};

  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(Boolean(state.isConnected))),
  );
  const subscription = AppState.addEventListener('change', (status) => {
    focusManager.setFocused(status === 'active');
  });
  return () => subscription.remove();
}

/** Run queued mutations, then refresh. Used after the cache is restored from storage. */
export async function resumeAndRefresh(client: QueryClient = queryClient) {
  await client.resumePausedMutations();
  await client.invalidateQueries();
}
