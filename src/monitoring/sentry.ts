/**
 * Crash and error reporting with Sentry.
 *
 * Off unless EXPO_PUBLIC_SENTRY_DSN is set, so the app runs without a Sentry account.
 * When it is set:
 *   - native crashes and unhandled JS errors are reported (with source maps once
 *     the config plugin uploads them during an EAS build)
 *   - screen changes become performance spans (expoRouterIntegration)
 *   - React Query failures are reported with the query key (see reportQueryError)
 *   - breadcrumbs record what the user did just before an error
 */
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';

export const isSentryEnabled = Boolean(dsn);

export function initSentry() {
  if (!isSentryEnabled) return;
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    release: Constants.expoConfig?.version,
    // Keep sampling low in production: every span counts against the quota.
    tracesSampleRate: __DEV__ ? 1.0 : 0.2,
    // Never send personal data (IP addresses, cookies) by default.
    sendDefaultPii: false,
    integrations: [Sentry.expoRouterIntegration()],
    enableAutoSessionTracking: true,
  });
}

/** Wraps the root component so render errors are captured. Returns it unchanged when off. */
export function withSentry<P extends Record<string, unknown>>(Root: React.ComponentType<P>) {
  return isSentryEnabled ? Sentry.wrap(Root) : Root;
}

/** Ties reports to an account id only — never a name or email. */
export function setMonitoringUser(id: string | null) {
  if (!isSentryEnabled) return;
  Sentry.setUser(id ? { id } : null);
}

export function addBreadcrumb(message: string, data?: Record<string, unknown>) {
  if (!isSentryEnabled) return;
  Sentry.addBreadcrumb({ category: 'app', message, data, level: 'info' });
}

export function reportError(error: unknown, context?: Record<string, unknown>) {
  // Tests trigger errors on purpose; only log them during real development.
  if (__DEV__ && process.env.NODE_ENV !== 'test') console.warn('[reportError]', error, context);
  if (!isSentryEnabled) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

/** Throws on purpose, to check that crashes reach Sentry. */
export function triggerTestError(): never {
  throw new Error('PawPortal test error: Sentry is wired up');
}
