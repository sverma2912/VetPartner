/**
 * Runs before every test file.
 * - Native modules that do not exist in Node are replaced with their official mocks.
 * - MSW intercepts fetch, so graphql-request talks to our fake handlers, not a server.
 */
import { onlineManager } from '@tanstack/react-query';

import { server } from './msw-server';

/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories must use require() */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
// The Sentry SDK is native and ESM-only; tests only need its API to exist.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  wrap: (component: unknown) => component,
  setUser: jest.fn(),
  addBreadcrumb: jest.fn(),
  captureException: jest.fn(),
  expoRouterIntegration: jest.fn(),
}));

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  onlineManager.setOnline(true);
});
afterAll(() => server.close());
