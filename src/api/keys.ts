/**
 * Query keys in one place. Keys are hierarchical so one invalidation can target
 * a whole family: invalidating ['appointments'] refreshes the list and every detail.
 */
export const queryKeys = {
  me: ['me'] as const,
  clinics: ['clinics'] as const,
  pets: {
    all: ['pets'] as const,
    list: () => ['pets', 'list'] as const,
    detail: (id: string) => ['pets', 'detail', id] as const,
  },
  appointments: {
    all: ['appointments'] as const,
    list: () => ['appointments', 'list'] as const,
    history: () => ['appointments', 'history'] as const,
    detail: (id: string) => ['appointments', 'detail', id] as const,
  },
};

/** Mutation keys let defaults (mutationFn, optimistic handlers) be registered once. */
export const mutationKeys = {
  bookAppointment: ['appointments', 'book'] as const,
  cancelAppointment: ['appointments', 'cancel'] as const,
  rescheduleAppointment: ['appointments', 'reschedule'] as const,
  addPet: ['pets', 'add'] as const,
  checkIn: ['appointments', 'check-in'] as const,
};
