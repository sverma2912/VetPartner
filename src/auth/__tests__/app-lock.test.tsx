import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Text } from 'react-native';

import { AppLockProvider, clearAppLockSetting, getLockSupport } from '../app-lock';

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(),
}));

const authenticate = LocalAuthentication.authenticateAsync as jest.Mock;

function renderApp() {
  return render(
    <AppLockProvider>
      <Text>Pet details</Text>
    </AppLockProvider>,
  );
}

beforeEach(async () => {
  authenticate.mockReset();
  await AsyncStorage.clear();
});

describe('app lock', () => {
  it('does nothing when the setting is off', async () => {
    await renderApp();
    expect(screen.getByText('Pet details')).toBeOnTheScreen();
    expect(screen.queryByText('PawPortal is locked')).toBeNull();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('locks on launch and unlocks after a successful check', async () => {
    await AsyncStorage.setItem('pawportal.appLock', 'on');
    authenticate.mockResolvedValue({ success: true });
    await renderApp();

    await waitFor(() => expect(authenticate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText('PawPortal is locked')).toBeNull());
  });

  it('stays locked, with an Unlock button, when the check fails or is cancelled', async () => {
    await AsyncStorage.setItem('pawportal.appLock', 'on');
    authenticate.mockResolvedValue({ success: false, error: 'user_cancel' });
    await renderApp();

    expect(await screen.findByText('PawPortal is locked')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeOnTheScreen();
  });

  it('is cleared on sign-out', async () => {
    await AsyncStorage.setItem('pawportal.appLock', 'on');
    await clearAppLockSetting();
    expect(await AsyncStorage.getItem('pawportal.appLock')).toBeNull();
  });

  it('reports why it is unavailable', async () => {
    (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValueOnce(false);
    expect(await getLockSupport()).toBe('notEnrolled');
    (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValueOnce(false);
    expect(await getLockSupport()).toBe('noHardware');
  });
});
