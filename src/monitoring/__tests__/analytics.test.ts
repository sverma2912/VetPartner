import {
  consoleDestination,
  identify,
  setAnalyticsDestinations,
  track,
  type AnalyticsDestination,
} from '../analytics';

function fakeDestination(): AnalyticsDestination & { track: jest.Mock; identify: jest.Mock } {
  return { track: jest.fn(), identify: jest.fn() };
}

afterEach(() => setAnalyticsDestinations([consoleDestination]));

describe('analytics', () => {
  it('sends each event to every destination', () => {
    const a = fakeDestination();
    const b = fakeDestination();
    setAnalyticsDestinations([a, b]);

    track('appointment_cancelled', { offline: true });

    expect(a.track).toHaveBeenCalledWith('appointment_cancelled', { offline: true });
    expect(b.track).toHaveBeenCalledWith('appointment_cancelled', { offline: true });
  });

  it('keeps going when one destination throws', () => {
    const broken = fakeDestination();
    broken.track.mockImplementation(() => {
      throw new Error('vendor SDK down');
    });
    const healthy = fakeDestination();
    setAnalyticsDestinations([broken, healthy]);

    expect(() => track('sign_out', {})).not.toThrow();
    expect(healthy.track).toHaveBeenCalledTimes(1);
  });

  it('passes the account id, or null on sign-out', () => {
    const d = fakeDestination();
    setAnalyticsDestinations([d]);
    identify('owner-1');
    identify(null);
    expect(d.identify.mock.calls).toEqual([['owner-1'], [null]]);
  });
});
