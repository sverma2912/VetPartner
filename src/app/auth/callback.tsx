/**
 * OAuth redirect target (pawportal://auth/callback, or /auth/callback on web).
 * On native the system browser session hands the result straight back to
 * expo-auth-session, so this screen is only seen on web, inside the popup,
 * where maybeCompleteAuthSession() (called in auth-context) closes it.
 */
import { Redirect } from 'expo-router';

export default function AuthCallback() {
  return <Redirect href="/" />;
}
