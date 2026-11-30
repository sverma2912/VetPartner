/**
 * HTTP endpoints for the mock OpenID Connect provider, mounted under /oidc:
 *
 *   GET  /oidc/.well-known/openid-configuration   discovery (expo-auth-session reads this)
 *   GET  /oidc/authorize                           sign-in page
 *   POST /oidc/authorize                           the user's choice → redirect with code
 *   POST /oidc/token                               code → tokens, refresh → new tokens
 *   POST /oidc/revoke                              sign-out
 *
 * There is one demo account and no password: this is a stand-in for a real
 * provider (Auth0, Entra ID, Okta...) so the app's PKCE code runs end to end.
 */
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { createOidcCore, isAllowedRedirect, OAuthError, type User } from './oidc-core';

export const OIDC_CLIENT_ID = 'pawportal-app';

const DEMO_USER: User = { sub: 'owner-1', name: 'Alex Morgan', email: 'alex@example.com' };
const MAX_BODY_BYTES = 10 * 1024;

export const oidc = createOidcCore({
  clientId: OIDC_CLIENT_ID,
  // Five minutes by default; set OIDC_ACCESS_TTL=90 to watch refreshes happen.
  accessTokenTtl: Number(process.env.OIDC_ACCESS_TTL ?? 300),
  refreshTokenTtl: 30 * 24 * 60 * 60,
  codeTtl: 60,
  signingSecret: randomBytes(32).toString('hex'),
});

/** Returns true if the request was for /oidc and has been answered. */
export async function handleOidc(req: IncomingMessage, res: ServerResponse, origin: string): Promise<boolean> {
  const url = new URL(req.url ?? '/', origin);
  if (!url.pathname.startsWith('/oidc/')) return false;
  const issuer = `${origin}/oidc`;
  const path = url.pathname.slice('/oidc'.length);

  // The app's web preview calls /token and /revoke from another origin (port).
  if (req.method === 'OPTIONS') {
    cors(res);
    res.writeHead(204).end();
    return true;
  }

  try {
    if (req.method === 'GET' && path === '/.well-known/openid-configuration') {
      cors(res);
      sendJson(res, 200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        revocation_endpoint: `${issuer}/revoke`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
        scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['HS256'],
      });
      return true;
    }

    if (req.method === 'GET' && path === '/authorize') {
      const params = Object.fromEntries(url.searchParams);
      // Never redirect to a URI that isn't allowed: show the error here instead.
      if (params.client_id !== OIDC_CLIENT_ID || !isAllowedRedirect(params.redirect_uri ?? '')) {
        sendHtml(res, 400, errorPage('This sign-in link isn’t valid for PawPortal.'));
        return true;
      }
      sendHtml(res, 200, signInPage(params));
      return true;
    }

    if (req.method === 'POST' && path === '/authorize') {
      const form = await readForm(req);
      const redirectUri = form.get('redirect_uri') ?? '';
      if (form.get('client_id') !== OIDC_CLIENT_ID || !isAllowedRedirect(redirectUri)) {
        sendHtml(res, 400, errorPage('This sign-in link isn’t valid for PawPortal.'));
        return true;
      }
      const back = new URL(redirectUri);
      const state = form.get('state');
      if (state) back.searchParams.set('state', state);

      if (form.get('decision') !== 'allow') {
        back.searchParams.set('error', 'access_denied');
      } else {
        try {
          back.searchParams.set(
            'code',
            oidc.createCode({
              clientId: OIDC_CLIENT_ID,
              redirectUri,
              codeChallenge: form.get('code_challenge') ?? '',
              codeChallengeMethod: form.get('code_challenge_method') ?? '',
              scope: form.get('scope') ?? 'openid',
              user: DEMO_USER,
            }),
          );
        } catch (error) {
          // The redirect URI is valid, so errors go back to the app as the spec says.
          back.searchParams.set('error', error instanceof OAuthError ? error.code : 'server_error');
          if (error instanceof Error) back.searchParams.set('error_description', error.message);
        }
      }
      res.writeHead(302, { location: back.toString(), 'cache-control': 'no-store' }).end();
      return true;
    }

    if (req.method === 'POST' && path === '/token') {
      cors(res);
      const form = await readForm(req);
      const grant = form.get('grant_type');
      const clientId = form.get('client_id') ?? '';
      const tokens =
        grant === 'authorization_code'
          ? oidc.exchangeCode(
              {
                code: form.get('code') ?? '',
                clientId,
                redirectUri: form.get('redirect_uri') ?? '',
                codeVerifier: form.get('code_verifier') ?? '',
              },
              issuer,
            )
          : grant === 'refresh_token'
            ? oidc.refresh({ refreshToken: form.get('refresh_token') ?? '', clientId }, issuer)
            : (() => {
                throw new OAuthError('unsupported_grant_type', `Unsupported grant_type: ${grant}`);
              })();
      console.log(`[oidc] ${grant} → new tokens (expire in ${tokens.expires_in}s)`);
      sendJson(res, 200, tokens);
      return true;
    }

    if (req.method === 'POST' && path === '/revoke') {
      cors(res);
      const form = await readForm(req);
      oidc.revoke(form.get('token') ?? '');
      console.log('[oidc] session revoked');
      // RFC 7009: answer 200 even for unknown tokens, so callers learn nothing.
      res.writeHead(200, { 'cache-control': 'no-store' }).end();
      return true;
    }

    sendJson(res, 404, { error: 'not_found' });
    return true;
  } catch (error) {
    if (error instanceof OAuthError) {
      console.log(`[oidc] rejected: ${error.code} (${error.message})`);
      sendJson(res, error.code === 'invalid_client' ? 401 : 400, {
        error: error.code,
        error_description: error.message,
      });
      return true;
    }
    throw error;
  }
}

function cors(res: ServerResponse) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type, accept');
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  // Token responses must never be cached (RFC 6749 section 5.1).
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', pragma: 'no-cache' });
  res.end(JSON.stringify(body));
}

function sendHtml(res: ServerResponse, status: number, html: string) {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    // The sign-in page must not be framed by another site (clickjacking).
    'x-frame-options': 'DENY',
    // No scripts at all. (No form-action rule: browsers apply it to the redirect
    // back to the app after the form posts, which would block sign-in.)
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
  });
  res.end(html);
}

async function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new OAuthError('invalid_request', 'Request body too large');
    chunks.push(chunk as Buffer);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

/** Everything placed in HTML comes from the query string, so all of it is escaped. */
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const FORWARDED = ['client_id', 'redirect_uri', 'state', 'scope', 'code_challenge', 'code_challenge_method'];

function signInPage(params: Record<string, string>): string {
  const hidden = FORWARDED.map(
    (name) => `<input type="hidden" name="${name}" value="${escapeHtml(params[name] ?? '')}">`,
  ).join('\n');
  return page(`
    <h1>Sign in to PawPortal</h1>
    <p class="muted">Demo identity provider. There is one account and no password.</p>
    <div class="account"><strong>${escapeHtml(DEMO_USER.name)}</strong><br><span class="muted">${escapeHtml(DEMO_USER.email)}</span></div>
    <form method="post" action="authorize">
      ${hidden}
      <button name="decision" value="allow" class="primary">Continue as ${escapeHtml(DEMO_USER.name.split(' ')[0])}</button>
      <button name="decision" value="deny">Cancel</button>
    </form>`);
}

function errorPage(message: string): string {
  return page(`<h1>Can’t sign in</h1><p>${escapeHtml(message)}</p>`);
}

function page(body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in · PawPortal</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; margin: 0; display: grid; place-items: center; min-height: 100vh; background: #f4f5f7; color: #111; }
  main { background: #fff; padding: 32px; border-radius: 16px; width: min(380px, 90vw); box-shadow: 0 2px 12px #0001; }
  h1 { font-size: 22px; margin: 0 0 8px; }
  .muted { color: #60646c; font-size: 14px; }
  .account { border: 1px solid #dddee3; border-radius: 12px; padding: 12px 16px; margin: 16px 0; }
  form { display: grid; gap: 8px; }
  button { font: inherit; min-height: 48px; border-radius: 12px; border: 1px solid #80838d; background: #fff; cursor: pointer; }
  button.primary { background: #0f766e; border-color: #0f766e; color: #fff; font-weight: 600; }
  button:focus-visible { outline: 3px solid #0f766e; outline-offset: 2px; }
</style></head>
<body><main>${body}</main></body></html>`;
}
