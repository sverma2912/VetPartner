// A static segment ("new") wins over the dynamic one ("[id]"), so /pet/new opens this screen.
import { useRef } from 'react';

import { useAddPet } from '@/api/hooks';
import { Screen } from '@/components/kit';
import { PetForm } from '@/features/pets/pet-form';
import { toAddPetInput } from '@/features/pets/schema';
import { closeOr } from '@/lib/navigation';
import { track } from '@/monitoring/analytics';

export default function NewPetScreen() {
  const addPet = useAddPet();
  // mutate() returns at once, so the button never shows "busy"; a fast double tap
  // would add the pet twice. Accept only the first submit.
  const submitted = useRef(false);

  return (
    <Screen edges={['bottom']}>
      <PetForm
        onSubmit={(values) => {
          if (submitted.current) return;
          submitted.current = true;
          track('pet_added', { species: values.species });
          // Optimistic: the pet shows on Home at once, and syncs later if offline.
          addPet.mutate(toAddPetInput(values));
          closeOr('/');
        }}
      />
    </Screen>
  );
}
