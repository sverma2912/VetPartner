import { directionsUrl, distanceKm, formatDistance } from '../geo';

const newtown = { latitude: -33.8975, longitude: 151.1793 };
const fitzroy = { latitude: -37.8013, longitude: 144.9787 };
const ponsonby = { latitude: -36.857, longitude: 174.7457 };

describe('distanceKm', () => {
  it('is zero to itself', () => {
    expect(distanceKm(newtown, newtown)).toBe(0);
  });

  it.each([
    // Known straight-line distances, to within 1%.
    ['Sydney → Melbourne', newtown, fitzroy, 707],
    ['Sydney → Auckland', newtown, ponsonby, 2150],
  ])('%s is about %s km', (_name, a, b, expected) => {
    expect(Math.abs(distanceKm(a, b) - expected) / expected).toBeLessThan(0.01);
  });

  it('is the same both ways', () => {
    expect(distanceKm(newtown, fitzroy)).toBeCloseTo(distanceKm(fitzroy, newtown), 9);
  });
});

describe('formatDistance', () => {
  it.each([
    [0.004, '10 m'],
    [0.846, '850 m'],
    [3.24, '3.2 km'],
    [42.4, '42 km'],
    [2147, '2,147 km'],
  ])('%s km reads as %s', (km, text) => {
    expect(formatDistance(km)).toBe(text);
  });
});

describe('directionsUrl', () => {
  const clinic = { ...newtown, label: 'Harbour Road Vet' };
  it('opens the platform’s maps app', () => {
    expect(directionsUrl(clinic, 'ios')).toBe('maps://?daddr=-33.8975,151.1793&q=Harbour%20Road%20Vet');
    expect(directionsUrl(clinic, 'android')).toBe('geo:0,0?q=-33.8975,151.1793(Harbour%20Road%20Vet)');
    expect(directionsUrl(clinic, 'web')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-33.8975,151.1793',
    );
  });
});
