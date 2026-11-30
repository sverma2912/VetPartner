/**
 * MSW mocks the network layer. Handlers match GraphQL operations by name,
 * so a test can replace one operation (for example, make a mutation fail)
 * with server.use(...) without touching the others.
 */
import { graphql, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { config } from '@/config';

import { clinics, makeAppointment, pets } from './fixtures';

export const api = graphql.link(config.apiUrl);

export const defaultHandlers = [
  api.query('Me', () =>
    HttpResponse.json({ data: { me: { id: 'owner-1', name: 'Alex Morgan', email: 'alex@example.com' } } }),
  ),
  api.query('Pets', () => HttpResponse.json({ data: { pets } })),
  api.query('Clinics', () => HttpResponse.json({ data: { clinics } })),
  api.query('Appointments', () => HttpResponse.json({ data: { appointments: [makeAppointment()] } })),
  api.mutation('CancelAppointment', ({ variables }) =>
    HttpResponse.json({
      data: { cancelAppointment: makeAppointment({ id: variables.id as string, status: 'CANCELLED' }) },
    }),
  ),
];

export const server = setupServer(...defaultHandlers);
