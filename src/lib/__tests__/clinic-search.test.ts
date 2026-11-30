import { matchesSearch } from '@/app/(app)/(tabs)/clinics';

// The screen file imports native modules; only its pure search function is tested here.
// Jest hoists jest.mock() above the import.
jest.mock('expo-location', () => ({}));

const clinic = { name: 'Bayview Vet Clinic', suburb: 'Ponsonby', address: '210 Ponsonby Rd, Ponsonby, Auckland 1011' };

describe('matchesSearch', () => {
  it.each([
    ['', true],
    ['bayview', true],
    ['PONSONBY', true],
    ['auckland vet', true], // every word must appear, in any order
    ['  bay   view ', true],
    ['newtown', false],
    ['bayview newtown', false],
  ])('"%s" → %s', (query, expected) => {
    expect(matchesSearch(clinic, query)).toBe(expected);
  });
});
