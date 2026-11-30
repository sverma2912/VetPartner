/**
 * OAuth 2.0 authorization-code flow with PKCE, using expo-auth-session.
 *
 * What happens when the user taps "Sign in":
 *   1. useAuthRequest creates a random code_verifier and sends its SHA-256 hash
 *      (the code_challenge) to the provider's authorize page in the system browser.
 *   2. The provider redirects back to pawportal://auth/callback?code=...
 *   3. We exchange the code + the original code_verifier for tokens.
 *      Only the app that started the flow knows the verifier, so a stolen code is useless.
 * A public mobile client has no client secret; PKCE is what replaces it.
 */
import {
  exchangeCodeAsync,
  fetchDiscoveryAsync,
  makeRedirectUri,
  refreshAsync,
  ResponseType,
  revokeAsync,
  TokenTypeHint,
  useAuthRequest,
  useAutoDiscovery,
  type TokenResponse,
} from 'expo-auth-session';
import { useEffect, useState } from 'react';

import { config } from '@/config';

import type { Session } from './storage';

export const redirectUri = makeRedirectUri({ scheme: config.scheme, path: 'auth/callback' });

function toSession(tokens: TokenResponse, previous?: Session): Session {
  return {
    kind: 'oidc',
    accessToken: tokens.accessToken,
    // Some providers do not return a new refresh token on refresh; keep the old one.
    refreshToken: tokens.refreshToken ?? previous?.refreshToken,
    idToken: tokens.idToken ?? previous?.idToken,
    expiresAt: tokens.expiresIn ? Date.now() + tokens.expiresIn * 1000 : undefined,
  };
}

/** Only render a component using this hook when isOidcConfigured is true. */
export function useOidcSignIn(onSession: (session: Session) => void) {
  const discovery = useAutoDiscovery(config.oidc.issuer);
  const [exchangeError, setExchangeError] = useState<string | null>(null);
  const [exchanging, setExchanging] = useState(false);

  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: config.oidc.clientId,
      scopes: [...config.oidc.scopes],
      redirectUri,
      responseType: ResponseType.Code,
      usePKCE: true,
    },
    discovery,
  );

  // An error from the provider's page is read straight from the response, not copied into state.
  const providerError =
    response?.type === 'error' ? (response.error?.message ?? 'Sign-in failed') : null;

  useEffect(() => {
    // Only a successful redirect continues; cancelled, dismissed and error responses stop here.
    if (response?.type !== 'success' || !request || !discovery) return;

    let active = true;
    // Deferred to a microtask so no state is set synchronously inside the effect.
    void Promise.resolve().then(() => active && setExchanging(true));
    exchangeCodeAsync(
      {
        clientId: config.oidc.clientId,
        code: response.params.code,
        redirectUri,
        extraParams: { code_verifier: request.codeVerifier ?? '' },
      },
      discovery,
    )
      .then((tokens) => active && onSession(toSession(tokens)))
      .catch(
        (e: unknown) => active && setExchangeError(e instanceof Error ? e.message : 'Sign-in failed'),
      )
      .finally(() => active && setExchanging(false));
    return () => {
      active = false;
    };
    // onSession is intentionally left out: a new callback identity must not restart the exchange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response, request, discovery]);

  return {
    ready: Boolean(request && discovery),
    busy: exchanging,
    error: exchangeError ?? providerError,
    signIn: () => {
      setExchangeError(null);
      return promptAsync();
    },
  };
}

const EXPIRY_MARGIN_MS = 60_000;

export function needsRefresh(session: Session): boolean {
  return (
    session.kind === 'oidc' &&
    session.expiresAt !== undefined &&
    session.expiresAt - EXPIRY_MARGIN_MS <= Date.now()
  );
}

/**
 * Ends the session at the provider (RFC 7009), so the refresh token can't be used
 * again even if a copy of it survives somewhere. Best effort: sign-out must still
 * finish when the provider can't be reached.
 */
export async function revokeSession(session: Session): Promise<void> {
  if (session.kind !== 'oidc' || !session.refreshToken) return;
  try {
    const discovery = await fetchDiscoveryAsync(config.oidc.issuer);
    if (!discovery.revocationEndpoint) return;
    await revokeAsync(
      { clientId: config.oidc.clientId, token: session.refreshToken, tokenTypeHint: TokenTypeHint.RefreshToken },
      discovery,
    );
  } catch {
    // Ignored on purpose; the token expires on its own.
  }
}

/** Returns a refreshed session, or null if the refresh token is missing or rejected. */
export async function refreshSession(session: Session): Promise<Session | null> {
  if (!session.refreshToken) return null;
  try {
    const discovery = await fetchDiscoveryAsync(config.oidc.issuer);
    const tokens = await refreshAsync(
      { clientId: config.oidc.clientId, refreshToken: session.refreshToken },
      discovery,
    );
    return toSession(tokens, session);
  } catch {
    return null;
  }
}
