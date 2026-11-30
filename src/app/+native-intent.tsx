/**
 * Expo Router calls this for every link that opens the app on iOS/Android
 * (custom scheme, universal link, QR code, link in an email or SMS),
 * before it navigates. It is the place to rewrite or record incoming URLs.
 */
import { rememberIncomingLink } from '@/auth/pending-link';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  // If the user is signed out, the route guard will send them to sign-in.
  // Remember where they were going so we can take them there afterwards.
  rememberIncomingLink(path);
  return path;
}
