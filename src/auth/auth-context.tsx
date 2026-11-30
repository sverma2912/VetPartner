/**
 * Holds the session and exposes sign-in / sign-out to the app.
 * The root layout reads `status` to decide which routes are reachable
 * (see Stack.Protected in src/app/_layout.tsx).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { configureApiAuth } from '@/api/client';
import { CACHE_STORAGE_KEY, queryClient } from '@/api/query-client';
import { identify, track } from '@/monitoring/analytics';
import { setMonitoringUser } from '@/monitoring/sentry';
import { unregisterTokenFromServer } from '@/notifications/server-registration';

import { clearAppLockSetting } from './app-lock';
import { needsRefresh, refreshSession, revokeSession } from './oidc';
import { setSignedInForLinks } from './pending-link';
import { loadSession, saveSession, type Session } from './storage';

// Closes the auth popup on web after the provider redirects back.
WebBrowser.maybeCompleteAuthSession();

type AuthState =
  | { status: 'loading'; session: null }
  | { status: 'signedOut'; session: null }
  | { status: 'signedIn'; session: Session };

type AuthContextValue = AuthState & {
  signInWithSession: (session: Session) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>({ status: 'loading', session: null });
  // The API client reads the session outside React, so keep the latest in a ref.
  const sessionRef = useRef<Session | null>(null);

  const apply = useCallback(async (session: Session | null) => {
    sessionRef.current = session;
    setSignedInForLinks(Boolean(session));
    await saveSession(session);
    setState(session ? { status: 'signedIn', session } : { status: 'signedOut', session: null });
  }, []);

  // A sign-out triggered by a 401 would make the unregister call below fail with
  // 401 too, which calls signOut again. This flag breaks that loop.
  const signingOut = useRef(false);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    try {
      track('sign_out', {});
      // Both need the current session, so they run before it is cleared.
      const session = sessionRef.current;
      await unregisterTokenFromServer();
      if (session) await revokeSession(session);
      identify(null);
      setMonitoringUser(null);
      await apply(null);
      // Never leave one user's data or settings behind for the next one.
      queryClient.clear();
      await Promise.all([AsyncStorage.removeItem(CACHE_STORAGE_KEY), clearAppLockSetting()]);
    } finally {
      signingOut.current = false;
    }
  }, [apply]);

  // Restore the saved session on launch.
  useEffect(() => {
    let active = true;
    loadSession().then((session) => {
      if (!active) return;
      sessionRef.current = session;
      setSignedInForLinks(Boolean(session));
      setState(session ? { status: 'signedIn', session } : { status: 'signedOut', session: null });
    });
    return () => {
      active = false;
    };
  }, []);

  // Give the API client a way to get a valid token and to report a 401.
  useEffect(() => {
    let refreshing: Promise<Session | null> | null = null;
    configureApiAuth({
      getAccessToken: async () => {
        const session = sessionRef.current;
        if (!session) return null;
        if (!needsRefresh(session)) return session.accessToken;
        // Share one refresh between requests that fire at the same time.
        refreshing ??= refreshSession(session).finally(() => {
          refreshing = null;
        });
        const next = await refreshing;
        if (!next) {
          await signOut();
          return null;
        }
        await apply(next);
        return next.accessToken;
      },
      onUnauthorized: () => {
        void signOut();
      },
    });
  }, [apply, signOut]);

  const value = useMemo<AuthContextValue>(() => {
    const signIn = async (session: Session) => {
      await apply(session);
      track('sign_in', { method: session.kind });
    };
    return {
      ...state,
      signInWithSession: signIn,
      signInDemo: () => signIn({ kind: 'demo', accessToken: 'demo-token' }),
      signOut,
    };
  }, [state, apply, signOut]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
