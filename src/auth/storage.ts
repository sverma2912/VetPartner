/**
 * Session storage. Tokens go in the device keychain/keystore (expo-secure-store).
 * SecureStore does not exist in a browser, so the web preview falls back to
 * AsyncStorage (localStorage) — fine for a demo, not for production web.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type Session = {
  kind: 'oidc' | 'demo';
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  /** Epoch milliseconds. Absent for the demo session, which never expires. */
  expiresAt?: number;
};

const KEY = 'pawportal.session';

export async function loadSession(): Promise<Session | null> {
  try {
    const raw =
      Platform.OS === 'web' ? await AsyncStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: Session | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (session) await AsyncStorage.setItem(KEY, JSON.stringify(session));
    else await AsyncStorage.removeItem(KEY);
    return;
  }
  if (session) await SecureStore.setItemAsync(KEY, JSON.stringify(session));
  else await SecureStore.deleteItemAsync(KEY);
}
