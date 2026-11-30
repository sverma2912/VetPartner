/**
 * Optional app lock with Face ID, Touch ID or the device's fingerprint/PIN.
 *
 * - Off by default; turned on from Profile, which first checks that the device
 *   has biometrics set up and that the person can pass the check.
 * - Locks on launch, and when returning to the app after more than
 *   LOCK_AFTER_MS in the background (so a quick switch to another app doesn't
 *   ask again).
 * - Covers the screen as soon as the app leaves the foreground, so the app
 *   switcher's snapshot doesn't show pet or appointment details.
 * - If biometrics stop working (e.g. removed in Settings), the device passcode is
 *   still accepted, so nobody is locked out of their own app.
 *
 * Not available on web: the setting reports "not supported" there.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SETTING_KEY = 'pawportal.appLock';
export const LOCK_AFTER_MS = 60_000;

export type LockSupport = 'ready' | 'notEnrolled' | 'noHardware' | 'unsupported';

/** Called on sign-out: the next person to sign in chooses for themselves. */
export function clearAppLockSetting() {
  return AsyncStorage.removeItem(SETTING_KEY);
}

export async function getLockSupport(): Promise<LockSupport> {
  if (Platform.OS === 'web') return 'unsupported';
  if (!(await LocalAuthentication.hasHardwareAsync())) return 'noHardware';
  if (!(await LocalAuthentication.isEnrolledAsync())) return 'notEnrolled';
  return 'ready';
}

async function authenticate(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Cancel',
    // Let the device passcode stand in after failed attempts.
    disableDeviceFallback: false,
  });
  return result.success;
}

type AppLockValue = {
  enabled: boolean;
  /** Turns the lock on after a successful check; false if the check failed or was cancelled. */
  enable: () => Promise<boolean>;
  disable: () => Promise<void>;
};

const AppLockContext = createContext<AppLockValue | null>(null);

export function useAppLock() {
  const value = use(AppLockContext);
  if (!value) throw new Error('useAppLock must be used inside <AppLockProvider>');
  return value;
}

export function AppLockProvider({ children }: PropsWithChildren) {
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [locked, setLocked] = useState(false);
  const [covered, setCovered] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);

  // Read the setting; lock straight away on launch if it's on.
  useEffect(() => {
    void AsyncStorage.getItem(SETTING_KEY).then((value) => {
      const on = value === 'on' && Platform.OS !== 'web';
      setEnabled(on);
      setLocked(on);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const subscription = AppState.addEventListener('change', (state) => {
      // The system auth prompt itself makes the app inactive; ignore that.
      if (prompting.current) return;
      if (state === 'active') {
        setCovered(false);
        const away = backgroundedAt.current ? Date.now() - backgroundedAt.current : 0;
        backgroundedAt.current = null;
        if (away > LOCK_AFTER_MS) setLocked(true);
      } else {
        // 'inactive' (iOS app switcher) or 'background': hide the content now.
        setCovered(true);
        backgroundedAt.current ??= Date.now();
      }
    });
    return () => subscription.remove();
  }, [enabled]);

  const unlock = useCallback(async () => {
    prompting.current = true;
    try {
      if (await authenticate('Unlock PawPortal')) setLocked(false);
    } finally {
      prompting.current = false;
    }
  }, []);

  // Ask as soon as the lock screen shows, without an extra tap.
  useEffect(() => {
    if (locked && loaded) void unlock();
  }, [locked, loaded, unlock]);

  const enable = useCallback(async () => {
    if ((await getLockSupport()) !== 'ready') return false;
    prompting.current = true;
    try {
      if (!(await authenticate('Confirm it’s you to turn on the app lock'))) return false;
    } finally {
      prompting.current = false;
    }
    await AsyncStorage.setItem(SETTING_KEY, 'on');
    setEnabled(true);
    return true;
  }, []);

  const disable = useCallback(async () => {
    await AsyncStorage.removeItem(SETTING_KEY);
    setEnabled(false);
    setLocked(false);
  }, []);

  return (
    <AppLockContext value={{ enabled, enable, disable }}>
      {children}
      {/* Drawn over the app; nothing underneath is reachable while it shows. */}
      {loaded && enabled && (locked || covered) ? (
        <LockScreen showUnlock={locked && !covered} onUnlock={() => void unlock()} />
      ) : null}
    </AppLockContext>
  );
}

function LockScreen({ showUnlock, onUnlock }: { showUnlock: boolean; onUnlock: () => void }) {
  const theme = useTheme();
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.lock, { backgroundColor: theme.background }]}
      accessibilityViewIsModal
      importantForAccessibility="yes">
      <AppText style={styles.icon} aria-hidden>
        🔒
      </AppText>
      <AppText variant="heading" accessibilityRole="header">
        PawPortal is locked
      </AppText>
      {showUnlock ? (
        <View style={styles.button}>
          <Button testID="unlock" title="Unlock" onPress={onUnlock} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lock: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four, zIndex: 100 },
  icon: { fontSize: 48, lineHeight: 60 },
  button: { alignSelf: 'stretch', maxWidth: 360, width: '100%', marginHorizontal: 'auto' },
});
