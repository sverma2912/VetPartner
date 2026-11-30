/**
 * Component test with React Native Testing Library: find things the way a
 * user would (by role and label), interact, and check what they would see.
 */
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { BookingForm } from '../booking-form';
import { upcomingDays } from '../schema';

const pets = [
  { id: 'pet-1', name: 'Biscuit' },
  { id: 'pet-2', name: 'Miso' },
];
const clinics = [{ id: 'clinic-1', name: 'Harbour Road Vet', suburb: 'Newtown' }];

describe('BookingForm', () => {
  it('shows an error for each missing choice and does not submit', async () => {
    const onSubmit = jest.fn();
    const user = userEvent.setup();
    await render(<BookingForm pets={pets} clinics={clinics} onSubmit={onSubmit} />);

    await user.press(screen.getByRole('button', { name: 'Book appointment' }));

    expect(await screen.findByText('Choose a pet')).toBeOnTheScreen();
    expect(screen.getByText('Choose a clinic')).toBeOnTheScreen();
    expect(screen.getByText('Choose a day')).toBeOnTheScreen();
    expect(screen.getByText('Choose a time')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits typed, validated values', async () => {
    const onSubmit = jest.fn();
    const user = userEvent.setup();
    await render(<BookingForm pets={pets} clinics={clinics} defaultPetId="pet-2" onSubmit={onSubmit} />);

    // defaultPetId preselects Miso, as when the form is opened from a pet or a deep link.
    expect(screen.getByRole('radio', { name: 'Miso' })).toBeSelected();

    await user.press(screen.getByRole('radio', { name: 'Harbour Road Vet, Newtown' }));
    await user.press(screen.getByRole('radio', { name: 'Dental' }));
    await user.press(screen.getByRole('radio', { name: upcomingDays(1)[0].label }));
    await user.press(screen.getByRole('radio', { name: '14:00' }));
    await user.type(screen.getByLabelText('Notes for the vet (optional)'), 'Sore tooth');
    await user.press(screen.getByRole('button', { name: 'Book appointment' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      petId: 'pet-2',
      clinicId: 'clinic-1',
      reason: 'DENTAL',
      day: upcomingDays(1)[0].value,
      time: '14:00',
      notes: 'Sore tooth',
    });
  });
});
