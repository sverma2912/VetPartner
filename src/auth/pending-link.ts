/**
 * Remembers a deep link that arrived while the user was signed out, so the app
 * can open it right after sign-in instead of dropping the user on the home tab.
 * Written by src/app/+native-intent.tsx, consumed by src/app/(app)/_layout.tsx.
 */
let signedIn = false;
let pendingPath: string | null = null;

export function setSignedInForLinks(value: boolean) {
  signedIn = value;
  if (!value) pendingPath = null;
}

/** Turns "pawportal://appointment/appt-1?x=1" into "/appointment/appt-1?x=1". */
export function toAppPath(urlOrPath: string): string {
  const withoutScheme = urlOrPath.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '/');
  return withoutScheme.startsWith('/') ? withoutScheme : `/${withoutScheme}`;
}

export function rememberIncomingLink(urlOrPath: string) {
  if (signedIn) return;
  const path = toAppPath(urlOrPath);
  // Nothing worth restoring for the root or the auth screens.
  if (path === '/' || path.startsWith('/sign-in') || path.startsWith('/auth/')) return;
  pendingPath = path;
}

export function consumePendingLink(): string | null {
  const path = pendingPath;
  pendingPath = null;
  return path;
}
