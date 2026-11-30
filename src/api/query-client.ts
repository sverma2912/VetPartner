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

import { addPowerModeListener, isLowPowerModeEnabled } from '../../modules/power-mode';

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
        ...queryTimingFor(false),
        // Must be at least as long as the persister's maxAge, or restored data is thrown away.
        gcTime: ONE_DAY,
        retry: 1,
      },
    },
  });
  registerMutationDefaults(client);
  return client;
}

/**
 * How eagerly queries refresh. In power-saving mode the app makes fewer requests:
 * data counts as fresh for 5 minutes instead of 30 seconds, and coming back to the
 * app no longer triggers a refetch. Pull-to-refresh still works in both modes.
 */
export function queryTimingFor(lowPowerMode: boolean) {
  return lowPowerMode
    ? { staleTime: 5 * 60_000, refetchOnWindowFocus: false }
    : { staleTime: 30_000, refetchOnWindowFocus: true };
}

export function applyPowerMode(client: QueryClient, lowPowerMode: boolean) {
  const current = client.getDefaultOptions();
  client.setDefaultOptions({
    ...current,
    queries: { ...current.queries, ...queryTimingFor(lowPowerMode) },
  });
}

export const queryClient = createQueryClient();

export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: CACHE_STORAGE_KEY,
  throttleTime: 1000,
});

/**
 * Change `buster` whenever the shape of cached data changes (a field added to a
 * query the screens rely on). A saved cache with a different buster is thrown away
 * on launch, so an updated app never shows data missing the new fields.
 *   v2: clinics gained timeZone, address, location and opening hours.
 */
export const persistOptions = { persister, maxAge: ONE_DAY, buster: 'v2' };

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

  // Native PowerMode module (modules/power-mode). A no-op where it isn't compiled in.
  applyPowerMode(queryClient, isLowPowerModeEnabled());
  const powerSubscription = addPowerModeListener(({ isLowPowerModeEnabled: lowPower }) =>
    applyPowerMode(queryClient, lowPower),
  );

  return () => {
    subscription.remove();
    powerSubscription.remove();
  };
}

/** Run queued mutations, then refresh. Used after the cache is restored from storage. */
export async function resumeAndRefresh(client: QueryClient = queryClient) {
  await client.resumePausedMutations();
  await client.invalidateQueries();
}
