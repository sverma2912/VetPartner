import { onlineManager } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { useBookAppointment, useClinics, usePets } from '@/api/hooks';
import { LoadingView, MessageView, Screen } from '@/components/kit';
import { BookingForm } from '@/features/booking/booking-form';
import { toBookingInput } from '@/features/booking/schema';
import { track } from '@/monitoring/analytics';
import { scheduleAppointmentReminder } from '@/notifications';

export default function BookScreen() {
  // Optional ?petId=... lets a link or the pet screen preselect the pet.
  const { petId } = useLocalSearchParams<{ petId?: string }>();
  const pets = usePets();
  const clinics = useClinics();
  const book = useBookAppointment();

  if (pets.isPending || clinics.isPending) {
    return pets.fetchStatus === 'paused' || clinics.fetchStatus === 'paused' ? (
      <MessageView title="You're offline" body="Booking needs your pets and clinics, which aren't saved yet." />
    ) : (
      <LoadingView />
    );
  }
  if (pets.isError || clinics.isError) {
    return (
      <MessageView
        title="We couldn't load the booking form"
        actionTitle="Try again"
        onAction={() => {
          void pets.refetch();
          void clinics.refetch();
        }}
      />
    );
  }

  return (
    <Screen edges={['bottom']}>
      <BookingForm
        pets={pets.data}
        clinics={clinics.data}
        defaultPetId={petId}
        onSubmit={(values) => {
          // mutate (not mutateAsync): the optimistic placeholder appears at once, and when
          // offline the request waits in the queue, so there is nothing to await here.
          track('appointment_booked', {
            reason: values.reason,
            clinicId: values.clinicId,
            offline: !onlineManager.isOnline(),
          });
          book.mutate(toBookingInput(values), {
            onSuccess: (appointment) => void scheduleAppointmentReminder(appointment),
          });
          router.dismissTo('/appointments');
        }}
      />
    </Screen>
  );
}
