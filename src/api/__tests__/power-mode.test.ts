/**
 * The Swift/Kotlin code can't run in Jest, so this checks the JavaScript side:
 * the safe fallback, and how the query client reacts to a power-mode change.
 */
import { applyPowerMode, queryTimingFor } from '@/api/query-client';
import { createTestQueryClient } from '@/test/render';

import { isAvailable, isLowPowerModeEnabled } from '../../../modules/power-mode';

describe('power mode', () => {
  it('falls back to "off" where the native module is missing (Jest, web, Expo Go)', () => {
    expect(isAvailable).toBe(false);
    expect(isLowPowerModeEnabled()).toBe(false);
  });

  it('makes queries less eager while power saving is on, and restores them after', () => {
    const client = createTestQueryClient();

    applyPowerMode(client, true);
    expect(client.getDefaultOptions().queries).toMatchObject({
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    });
    // Unrelated defaults are kept.
    expect(client.getDefaultOptions().queries?.retry).toBe(false);

    applyPowerMode(client, false);
    expect(client.getDefaultOptions().queries).toMatchObject(queryTimingFor(false));
  });
});
