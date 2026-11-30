/**
 * JavaScript side of the PowerMode native module (Swift in ios/, Kotlin in android/).
 *
 * requireOptionalNativeModule returns null where the native code isn't compiled in:
 * Expo Go, the web preview and Jest. Every function here falls back to "not in
 * power-saving mode" in that case, so callers never need to check the platform.
 */
import { requireOptionalNativeModule, type EventSubscription, type NativeModule } from 'expo';

export type PowerModeChangeEvent = { isLowPowerModeEnabled: boolean };

type PowerModeEvents = {
  onChange: (event: PowerModeChangeEvent) => void;
};

declare class PowerModeNativeModule extends NativeModule<PowerModeEvents> {
  isLowPowerModeEnabled(): boolean;
}

const native = requireOptionalNativeModule<PowerModeNativeModule>('PowerMode');

/** True when this build includes the native module. */
export const isAvailable = native !== null;

/** iOS Low Power Mode or Android Battery Saver. */
export function isLowPowerModeEnabled(): boolean {
  return native?.isLowPowerModeEnabled() ?? false;
}

export function addPowerModeListener(
  listener: (event: PowerModeChangeEvent) => void,
): EventSubscription {
  return native?.addListener('onChange', listener) ?? { remove: () => {} };
}
