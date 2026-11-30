import { parseIsoDate, petSchema, toAddPetInput } from '../schema';

const valid = { name: ' Pepper ', species: 'CAT' as const, breed: 'Ragdoll', birthDate: '2022-05-01', weightKg: '4.25' };

const errorFor = (overrides: Partial<typeof valid>) =>
  petSchema.safeParse({ ...valid, ...overrides }).error?.issues[0]?.message;

describe('petSchema', () => {
  it('accepts a complete pet', () => {
    expect(petSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    [{ name: '   ' }, 'Enter a name'],
    [{ birthDate: '01/05/2022' }, 'Use the format YYYY-MM-DD, e.g. 2021-03-14'],
    [{ birthDate: '2022-02-30' }, 'Use the format YYYY-MM-DD, e.g. 2021-03-14'],
    [{ birthDate: '2999-01-01' }, 'Birth date can’t be in the future'],
    [{ birthDate: '1900-01-01' }, 'Check the year'],
    [{ weightKg: 'heavy' }, 'Enter a weight in kg, e.g. 4.5'],
    [{ weightKg: '4.' }, 'Enter a weight in kg, e.g. 4.5'],
    [{ weightKg: '0' }, 'Weight must be between 0 and 150 kg'],
    [{ weightKg: '200' }, 'Weight must be between 0 and 150 kg'],
  ])('rejects %j with "%s"', (overrides, message) => {
    expect(errorFor(overrides)).toBe(message);
  });
});

describe('toAddPetInput', () => {
  it('trims text and turns the weight into a number', () => {
    expect(toAddPetInput(petSchema.parse(valid))).toEqual({
      name: 'Pepper',
      species: 'CAT',
      breed: 'Ragdoll',
      birthDate: '2022-05-01',
      weightKg: 4.25,
    });
  });
});

describe('parseIsoDate', () => {
  it('only accepts real calendar dates', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull(); // leap year
    expect(parseIsoDate('2023-02-29')).toBeNull();
    expect(parseIsoDate('2023-13-01')).toBeNull();
  });
});
