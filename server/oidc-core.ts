/**
 * The rules of a small OAuth 2.0 / OpenID Connect provider, with no HTTP in it,
 * so every rule can be unit-tested (see oidc-core.test.ts).
 *
 * Authorization code flow with PKCE (RFC 7636):
 *   1. The app makes a random code_verifier and sends SHA-256(verifier) as the
 *      code_challenge to /authorize.
 *   2. After the user agrees, /authorize redirects back with a one-time `code`.
 *   3. The app sends the code AND the original verifier to /token. Only the app
 *      that started the flow knows the verifier, so a stolen code is useless.
 *
 * Refresh tokens rotate (RFC 6819 / OAuth 2.0 Security BCP): every refresh returns
 * a new refresh token and retires the old one. If a retired token is ever used
 * again, someone has a copy of it, so the whole token family is revoked.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type OidcConfig = {
  clientId: string;
  /** Access token lifetime in seconds. Short, so refresh happens often in the demo. */
  accessTokenTtl: number;
  refreshTokenTtl: number;
  codeTtl: number;
  /** Signs ID tokens (HS256). A real provider uses an asymmetric key and publishes it as JWKS. */
  signingSecret: string;
  now?: () => number;
};

export type User = { sub: string; name: string; email: string };

export type TokenResponse = {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  id_token: string;
  scope: string;
};

/** RFC 6749 error, sent back as { error, error_description } with HTTP 400. */
export class OAuthError extends Error {
  constructor(
    readonly code: 'invalid_request' | 'invalid_client' | 'invalid_grant' | 'unsupported_grant_type',
    description: string,
  ) {
    super(description);
  }
}

type PendingCode = {
  clientId: string;
  redirectUri: string;
  challenge: string;
  scope: string;
  user: User;
  expiresAt: number;
};

type AccessToken = { user: User; family: string; expiresAt: number };
type RefreshToken = { user: User; scope: string; family: string; expiresAt: number; retired: boolean };

const base64url = (buffer: Buffer) => buffer.toString('base64url');
const randomToken = () => base64url(randomBytes(32));

/** BASE64URL(SHA256(verifier)), as RFC 7636 section 4.2 defines for S256. */
export function s256(verifier: string): string {
  return base64url(createHash('sha256').update(verifier).digest());
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Redirect URIs this demo client may use: the app's own scheme, Expo Go
 * (exp://...), and a local web preview. A real provider requires exact,
 * pre-registered URIs.
 */
export function isAllowedRedirect(uri: string): boolean {
  try {
    const url = new URL(uri);
    if (url.protocol === 'pawportal:' || url.protocol === 'exp:') return true;
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      ['localhost', '127.0.0.1'].includes(url.hostname) &&
      url.pathname.endsWith('/auth/callback')
    );
  } catch {
    return false;
  }
}

export function createOidcCore(config: OidcConfig) {
  const now = config.now ?? Date.now;
  const codes = new Map<string, PendingCode>();
  const accessTokens = new Map<string, AccessToken>();
  const refreshTokens = new Map<string, RefreshToken>();

  function issueTokens(user: User, scope: string, family: string, issuer: string): TokenResponse {
    const access = randomToken();
    const refresh = randomToken();
    accessTokens.set(access, { user, family, expiresAt: now() + config.accessTokenTtl * 1000 });
    refreshTokens.set(refresh, {
      user,
      scope,
      family,
      expiresAt: now() + config.refreshTokenTtl * 1000,
      retired: false,
    });
    return {
      access_token: access,
      token_type: 'Bearer',
      expires_in: config.accessTokenTtl,
      refresh_token: refresh,
      id_token: signIdToken(user, issuer),
      scope,
    };
  }

  function signIdToken(user: User, issuer: string): string {
    const issuedAt = Math.floor(now() / 1000);
    const header = base64url(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
    const payload = base64url(
      Buffer.from(
        JSON.stringify({
          iss: issuer,
          aud: config.clientId,
          sub: user.sub,
          name: user.name,
          email: user.email,
          iat: issuedAt,
          exp: issuedAt + config.accessTokenTtl,
        }),
      ),
    );
    const signature = base64url(createHmac('sha256', config.signingSecret).update(`${header}.${payload}`).digest());
    return `${header}.${payload}.${signature}`;
  }

  function revokeFamily(family: string) {
    for (const [token, row] of refreshTokens) if (row.family === family) refreshTokens.delete(token);
    // Access tokens from the same session stop working at once, not at expiry.
    for (const [token, row] of accessTokens) if (row.family === family) accessTokens.delete(token);
  }

  return {
    /** Step 1 → 2: the user agreed on the sign-in page. Returns the one-time code. */
    createCode(input: {
      clientId: string;
      redirectUri: string;
      codeChallenge: string;
      codeChallengeMethod: string;
      scope: string;
      user: User;
    }): string {
      if (input.clientId !== config.clientId) throw new OAuthError('invalid_client', 'Unknown client');
      if (!isAllowedRedirect(input.redirectUri)) throw new OAuthError('invalid_request', 'redirect_uri is not allowed');
      // Public clients must use PKCE, and only the S256 method ("plain" offers no protection).
      if (input.codeChallengeMethod !== 'S256' || !/^[\w-]{43}$/.test(input.codeChallenge)) {
        throw new OAuthError('invalid_request', 'PKCE with code_challenge_method=S256 is required');
      }
      const code = randomToken();
      codes.set(code, {
        clientId: input.clientId,
        redirectUri: input.redirectUri,
        challenge: input.codeChallenge,
        scope: input.scope,
        user: input.user,
        expiresAt: now() + config.codeTtl * 1000,
      });
      return code;
    },

    /** Step 3: grant_type=authorization_code. */
    exchangeCode(
      input: { code: string; clientId: string; redirectUri: string; codeVerifier: string },
      issuer: string,
    ): TokenResponse {
      const pending = codes.get(input.code);
      // Codes are single-use: removed before any check, so a failed attempt can't be retried.
      codes.delete(input.code);
      if (!pending || pending.expiresAt <= now()) throw new OAuthError('invalid_grant', 'Code is invalid or expired');
      if (pending.clientId !== input.clientId) throw new OAuthError('invalid_grant', 'Code was issued to another client');
      if (pending.redirectUri !== input.redirectUri) throw new OAuthError('invalid_grant', 'redirect_uri does not match');
      if (!input.codeVerifier || !safeEqual(s256(input.codeVerifier), pending.challenge)) {
        throw new OAuthError('invalid_grant', 'PKCE verification failed');
      }
      return issueTokens(pending.user, pending.scope, randomToken(), issuer);
    },

    /** grant_type=refresh_token, with rotation and reuse detection. */
    refresh(input: { refreshToken: string; clientId: string }, issuer: string): TokenResponse {
      if (input.clientId !== config.clientId) throw new OAuthError('invalid_client', 'Unknown client');
      const row = refreshTokens.get(input.refreshToken);
      if (!row) throw new OAuthError('invalid_grant', 'Refresh token is invalid');
      if (row.retired) {
        // A retired token came back: assume it was stolen and end every session in its family.
        revokeFamily(row.family);
        throw new OAuthError('invalid_grant', 'Refresh token was already used');
      }
      if (row.expiresAt <= now()) {
        refreshTokens.delete(input.refreshToken);
        throw new OAuthError('invalid_grant', 'Refresh token expired');
      }
      row.retired = true;
      return issueTokens(row.user, row.scope, row.family, issuer);
    },

    /** RFC 7009: revoking a refresh token ends its whole session family. Always succeeds. */
    revoke(token: string) {
      const row = refreshTokens.get(token);
      if (row) revokeFamily(row.family);
      accessTokens.delete(token);
    },

    /** Used by the API on every request. */
    validateAccessToken(token: string): User | null {
      const row = accessTokens.get(token);
      if (!row) return null;
      if (row.expiresAt <= now()) {
        accessTokens.delete(token);
        return null;
      }
      return row.user;
    },
  };
}

export type OidcCore = ReturnType<typeof createOidcCore>;
