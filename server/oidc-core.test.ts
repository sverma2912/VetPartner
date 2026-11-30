/**
 * Run with: npm run test:server   (Node's built-in test runner, via tsx)
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { beforeEach, describe, it } from 'node:test';

import { createOidcCore, isAllowedRedirect, OAuthError, s256, type OidcCore } from './oidc-core';

const ISSUER = 'http://localhost:4000/oidc';
const CLIENT = 'pawportal-app';
const REDIRECT = 'pawportal://auth/callback';
const user = { sub: 'owner-1', name: 'Alex Morgan', email: 'alex@example.com' };

let clock = 0;
let core: OidcCore;

function newVerifier() {
  return randomBytes(32).toString('base64url');
}

function startFlow(verifier = newVerifier()) {
  const code = core.createCode({
    clientId: CLIENT,
    redirectUri: REDIRECT,
    codeChallenge: s256(verifier),
    codeChallengeMethod: 'S256',
    scope: 'openid profile',
    user,
  });
  return { code, verifier };
}

function exchange(code: string, verifier: string, redirectUri = REDIRECT) {
  return core.exchangeCode({ code, clientId: CLIENT, redirectUri, codeVerifier: verifier }, ISSUER);
}

function rejects(fn: () => unknown, code: OAuthError['code'], message?: RegExp) {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof OAuthError);
    assert.equal(error.code, code);
    if (message) assert.match(error.message, message);
    return true;
  });
}

beforeEach(() => {
  clock = 1_000_000;
  core = createOidcCore({
    clientId: CLIENT,
    accessTokenTtl: 60,
    refreshTokenTtl: 3600,
    codeTtl: 30,
    signingSecret: 'test',
    now: () => clock,
  });
});

describe('PKCE', () => {
  it('matches the RFC 7636 example (Appendix B)', () => {
    assert.equal(
      s256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('issues tokens when the verifier matches', () => {
    const { code, verifier } = startFlow();
    const tokens = exchange(code, verifier);
    assert.equal(tokens.token_type, 'Bearer');
    assert.equal(tokens.expires_in, 60);
    assert.deepEqual(core.validateAccessToken(tokens.access_token), user);
  });

  it('rejects a stolen code used without the right verifier', () => {
    const { code } = startFlow();
    rejects(() => exchange(code, newVerifier()), 'invalid_grant', /PKCE/);
  });

  it('requires S256; "plain" and missing challenges are refused', () => {
    const base = { clientId: CLIENT, redirectUri: REDIRECT, scope: 'openid', user };
    const verifier = newVerifier();
    rejects(
      () => core.createCode({ ...base, codeChallenge: verifier, codeChallengeMethod: 'plain' }),
      'invalid_request',
    );
    rejects(() => core.createCode({ ...base, codeChallenge: '', codeChallengeMethod: 'S256' }), 'invalid_request');
  });
});

describe('authorization codes', () => {
  it('work once only', () => {
    const { code, verifier } = startFlow();
    exchange(code, verifier);
    rejects(() => exchange(code, verifier), 'invalid_grant');
  });

  it('cannot be retried after a failed attempt', () => {
    const { code, verifier } = startFlow();
    rejects(() => exchange(code, newVerifier()), 'invalid_grant');
    rejects(() => exchange(code, verifier), 'invalid_grant');
  });

  it('expire', () => {
    const { code, verifier } = startFlow();
    clock += 31_000;
    rejects(() => exchange(code, verifier), 'invalid_grant', /expired/);
  });

  it('must be redeemed with the same redirect URI', () => {
    const { code, verifier } = startFlow();
    rejects(() => exchange(code, verifier, 'pawportal://elsewhere'), 'invalid_grant', /redirect_uri/);
  });
});

describe('access tokens', () => {
  it('stop working when they expire', () => {
    const { code, verifier } = startFlow();
    const { access_token } = exchange(code, verifier);
    clock += 61_000;
    assert.equal(core.validateAccessToken(access_token), null);
  });

  it('are unknown if made up', () => {
    assert.equal(core.validateAccessToken('not-a-real-token'), null);
  });
});

describe('refresh tokens', () => {
  it('rotate: each refresh returns a new pair and retires the old refresh token', () => {
    const { code, verifier } = startFlow();
    const first = exchange(code, verifier);
    const second = core.refresh({ refreshToken: first.refresh_token, clientId: CLIENT }, ISSUER);
    assert.notEqual(second.refresh_token, first.refresh_token);
    assert.notEqual(second.access_token, first.access_token);
    assert.deepEqual(core.validateAccessToken(second.access_token), user);
  });

  it('reuse of a retired token revokes the whole session, including live access tokens', () => {
    const { code, verifier } = startFlow();
    const first = exchange(code, verifier);
    const second = core.refresh({ refreshToken: first.refresh_token, clientId: CLIENT }, ISSUER);

    // An attacker replays the old refresh token.
    rejects(() => core.refresh({ refreshToken: first.refresh_token, clientId: CLIENT }, ISSUER), 'invalid_grant', /already used/);

    // The legitimate session is ended too: its refresh and access tokens no longer work.
    rejects(() => core.refresh({ refreshToken: second.refresh_token, clientId: CLIENT }, ISSUER), 'invalid_grant');
    assert.equal(core.validateAccessToken(second.access_token), null);
  });

  it('revocation (sign-out) ends the session', () => {
    const { code, verifier } = startFlow();
    const tokens = exchange(code, verifier);
    core.revoke(tokens.refresh_token);
    assert.equal(core.validateAccessToken(tokens.access_token), null);
    rejects(() => core.refresh({ refreshToken: tokens.refresh_token, clientId: CLIENT }, ISSUER), 'invalid_grant');
  });

  it('expire', () => {
    const { code, verifier } = startFlow();
    const tokens = exchange(code, verifier);
    clock += 3_601_000;
    rejects(() => core.refresh({ refreshToken: tokens.refresh_token, clientId: CLIENT }, ISSUER), 'invalid_grant', /expired/);
  });
});

describe('redirect URIs', () => {
  it('allows the app, Expo Go and a local web preview only', () => {
    assert.ok(isAllowedRedirect('pawportal://auth/callback'));
    assert.ok(isAllowedRedirect('exp://192.168.1.10:8081/--/auth/callback'));
    assert.ok(isAllowedRedirect('http://localhost:8081/auth/callback'));
    assert.ok(!isAllowedRedirect('https://attacker.example/auth/callback'));
    assert.ok(!isAllowedRedirect('http://localhost:8081/somewhere-else'));
    assert.ok(!isAllowedRedirect('not a url'));
  });
});
