import { CHECK_INTERVAL_MS, shouldCheck } from '../update-banner';

// Only the pure scheduling rule is tested; expo-updates itself needs a release build.
jest.mock('expo-updates', () => ({ isEnabled: false }));

describe('shouldCheck', () => {
  const now = 1_000_000_000;
  it('checks on first launch', () => expect(shouldCheck(null, now)).toBe(true));
  it('waits 30 minutes between checks', () => {
    expect(shouldCheck(now - CHECK_INTERVAL_MS + 1, now)).toBe(false);
    expect(shouldCheck(now - CHECK_INTERVAL_MS, now)).toBe(true);
  });
});
