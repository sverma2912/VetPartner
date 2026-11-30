/**
 * Tells the API which device to notify.
 *
 * The token is remembered on the device so sign-out can unregister exactly that
 * token. Without this, the next person to sign in on a shared phone would get
 * the previous owner's appointment notifications.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { gqlRequest } from '@/api/client';
import { RegisterPushTokenMutation, UnregisterPushTokenMutation } from '@/api/documents';
import { reportError } from '@/monitoring/sentry';

const TOKEN_KEY = 'pawportal.pushToken';

export async function registerTokenWithServer(token: string): Promise<void> {
  await gqlRequest(RegisterPushTokenMutation, { token });
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

/** Best effort: sign-out must still finish if the API can't be reached. */
export async function unregisterTokenFromServer(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  try {
    await gqlRequest(UnregisterPushTokenMutation, { token });
  } catch (error) {
    reportError(error, { action: 'unregister_push_token' });
  } finally {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}
