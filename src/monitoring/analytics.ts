/**
 * Product analytics behind one small, typed API.
 *
 * Screens call track('appointment_booked', {...}). Which vendor receives the
 * event (Segment, RudderStack, Amplitude...) is decided here, in one place:
 * swapping vendors never touches a screen.
 *
 * Every event name and its properties are declared in AnalyticsEvents, so a
 * typo or a missing property is a type error, not a silent hole in a dashboard.
 *
 * Events also become Sentry breadcrumbs, so an error report shows what the
 * user did just before it.
 */
import { addBreadcrumb } from './sentry';

export type AnalyticsEvents = {
  sign_in: { method: 'oidc' | 'demo' };
  sign_out: Record<string, never>;
  screen_viewed: { path: string };
  appointment_booked: { reason: string; clinicId: string; offline: boolean };
  appointment_cancelled: { offline: boolean };
  appointment_rescheduled: { offline: boolean };
  pet_added: { species: string };
  checked_in: Record<string, never>;
  reminder_scheduled: { test: boolean };
  push_registered: { ok: boolean };
  deep_link_opened: { path: string; source: 'link' | 'notification' };
};

export type EventName = keyof AnalyticsEvents;

/** What a vendor adapter must implement. A Segment or RudderStack client fits this shape. */
export type AnalyticsDestination = {
  track: (event: string, properties: Record<string, unknown>) => void;
  identify: (userId: string | null) => void;
};

/** Logs events to the console in development. The default when no vendor is configured. */
export const consoleDestination: AnalyticsDestination = {
  track: (event, properties) => {
    if (__DEV__) console.log(`[analytics] ${event}`, properties);
  },
  identify: (userId) => {
    if (__DEV__) console.log('[analytics] identify', userId);
  },
};

let destinations: AnalyticsDestination[] = [consoleDestination];

/**
 * Replace where events go. For example, with Segment:
 *   const segment = createClient({ writeKey });
 *   setAnalyticsDestinations([{ track: (e, p) => segment.track(e, p), identify: (id) => id ? segment.identify(id) : segment.reset() }]);
 */
export function setAnalyticsDestinations(next: AnalyticsDestination[]) {
  destinations = next;
}

export function track<E extends EventName>(event: E, properties: AnalyticsEvents[E]) {
  addBreadcrumb(event, properties);
  for (const destination of destinations) {
    try {
      destination.track(event, properties);
    } catch {
      // Analytics must never break the app.
    }
  }
}

export function identify(userId: string | null) {
  for (const destination of destinations) {
    try {
      destination.identify(userId);
    } catch {
      // ignore
    }
  }
}
