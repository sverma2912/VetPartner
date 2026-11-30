/**
 * Runtime configuration. Values starting with EXPO_PUBLIC_ are read from .env
 * and inlined at build time (see .env.example).
 */
export const config = {
  /** On an Android emulator use http://10.0.2.2:4000/graphql; on a phone use your PC's LAN IP. */
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/graphql',
  oidc: {
    issuer: process.env.EXPO_PUBLIC_OIDC_ISSUER ?? '',
    clientId: process.env.EXPO_PUBLIC_OIDC_CLIENT_ID ?? '',
    scopes: (process.env.EXPO_PUBLIC_OIDC_SCOPES ?? 'openid profile email offline_access').split(' '),
  },
  /** Deep-link scheme, must match "scheme" in app.json. */
  scheme: 'pawportal',
} as const;

export const isOidcConfigured = Boolean(config.oidc.issuer && config.oidc.clientId);
