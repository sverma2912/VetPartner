/**
 * Runtime configuration. Values starting with EXPO_PUBLIC_ are read from .env
 * and inlined at build time (see .env.example).
 */
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/graphql';

/** The mock API also runs a demo OpenID Connect provider at /oidc (server/oidc-http.ts). */
const mockIssuer = `${new URL(apiUrl).origin}/oidc`;

export const config = {
  /** On an Android emulator use http://10.0.2.2:4000/graphql; on a phone use your PC's LAN IP. */
  apiUrl,
  oidc: {
    // Set both in .env to use a real provider (Auth0, Entra ID, Okta, Keycloak...).
    issuer: process.env.EXPO_PUBLIC_OIDC_ISSUER || mockIssuer,
    clientId: process.env.EXPO_PUBLIC_OIDC_CLIENT_ID || 'pawportal-app',
    scopes: (process.env.EXPO_PUBLIC_OIDC_SCOPES ?? 'openid profile email offline_access').split(' '),
  },
  /** Deep-link scheme, must match "scheme" in app.json. */
  scheme: 'pawportal',
} as const;

export const isOidcConfigured = Boolean(config.oidc.issuer && config.oidc.clientId);
export const isMockIssuer = config.oidc.issuer === mockIssuer;
