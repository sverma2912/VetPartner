import { useSyncExternalStore } from 'react';

import {
  addPowerModeListener,
  isAvailable,
  isLowPowerModeEnabled,
} from '../../modules/power-mode';

const subscribe = (onChange: () => void) => {
  const subscription = addPowerModeListener(onChange);
  return () => subscription.remove();
};

/** Live power-saving state from the native PowerMode module. */
export function usePowerMode() {
  const lowPowerMode = useSyncExternalStore(subscribe, isLowPowerModeEnabled, () => false);
  return { available: isAvailable, lowPowerMode };
}
