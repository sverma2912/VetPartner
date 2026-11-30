import AsyncStorage from '@react-native-async-storage/async-storage';
import { HttpResponse } from 'msw';

import { configureApiAuth } from '@/api/client';
import { api, server } from '@/test/msw-server';

import { registerTokenWithServer, unregisterTokenFromServer } from '../server-registration';

const TOKEN = 'ExponentPushToken[abc123]';

beforeEach(async () => {
  configureApiAuth({ getAccessToken: async () => 'test-token', onUnauthorized: jest.fn() });
  await AsyncStorage.clear();
});

it('registers the token with the API and remembers it', async () => {
  const sent = jest.fn();
  server.use(
    api.mutation('RegisterPushToken', ({ variables }) => {
      sent(variables.token);
      return HttpResponse.json({ data: { registerPushToken: true } });
    }),
  );
  await registerTokenWithServer(TOKEN);
  expect(sent).toHaveBeenCalledWith(TOKEN);
  expect(await AsyncStorage.getItem('pawportal.pushToken')).toBe(TOKEN);
});

it('unregisters on sign-out, and forgets the token even if the API is down', async () => {
  await AsyncStorage.setItem('pawportal.pushToken', TOKEN);
  server.use(api.mutation('UnregisterPushToken', () => HttpResponse.error()));

  await expect(unregisterTokenFromServer()).resolves.toBeUndefined();
  expect(await AsyncStorage.getItem('pawportal.pushToken')).toBeNull();
});

it('does nothing when this device never registered', async () => {
  // No handler for UnregisterPushToken: any request would fail the test (onUnhandledRequest: 'error').
  await expect(unregisterTokenFromServer()).resolves.toBeUndefined();
});
