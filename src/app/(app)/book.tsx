import { onlineManager } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';

import { useBookAppointment, useClinics, usePets } from '@/api/hooks';
import { LoadingView, MessageView, Screen } from '@/components/kit';
import { BookingForm } from '@/features/booking/booking-form';
import { REASONS, toBookingInput } from '@/features/booking/schema';
import { track } from '@/monitoring/analytics';
import { scheduleAppointmentReminder } from '@/notifications';

export default function BookScreen() {
  // Optional ?petId=...&clinicId=...&reason=... let a link or another screen preselect
  // choices. Route params are untrusted text: each is only used if it matches a real option.
  const { petId, clinicId, reason } = useLocalSearchParams<{
    petId?: string;
    clinicId?: string;
    reason?: string;
  }>();
  const defaultReason = REASONS.find((r) => r === reason);
  const pets = usePets();
  const clinics = useClinics();
  const book = useBookAppointment();
  // Accept only the first submit: a fast double tap must not book twice.
  const submitted = useRef(false);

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
        defaultClinicId={clinicId}
        defaultReason={defaultReason}
        onSubmit={(values) => {
          if (submitted.current) return;
          submitted.current = true;
          // mutate (not mutateAsync): the optimistic placeholder appears at once, and when
          // offline the request waits in the queue, so there is nothing to await here.
          track('appointment_booked', {
            reason: values.reason,
            clinicId: values.clinicId,
            offline: !onlineManager.isOnline(),
          });
          const timeZone = clinics.data.find((c) => c.id === values.clinicId)?.timeZone;
          book.mutate(toBookingInput(values, timeZone), {
            onSuccess: (appointment) => void scheduleAppointmentReminder(appointment),
          });
          router.dismissTo('/appointments');
        }}
      />
    </Screen>
  );
}
