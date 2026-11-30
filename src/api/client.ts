/**
 * graphql-request client.
 * - requestMiddleware adds the bearer token to every request.
 * - responseMiddleware reports a 401 so the auth layer can sign the user out.
 * The auth layer plugs itself in through configureApiAuth(), which keeps this
 * file free of React and easy to test.
 */
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { GraphQLClient, type RequestDocument, type Variables } from 'graphql-request';

import { config } from '@/config';

type ApiAuth = {
  getAccessToken: () => Promise<string | null>;
  onUnauthorized: () => void;
};

let auth: ApiAuth = { getAccessToken: async () => null, onUnauthorized: () => {} };

export function configureApiAuth(next: ApiAuth) {
  auth = next;
}

function statusOf(response: unknown): number | undefined {
  if (typeof response !== 'object' || response === null) return undefined;
  const inner = (response as { response?: { status?: number } }).response;
  return inner?.status ?? (response as { status?: number }).status;
}

export const gqlClient = new GraphQLClient(config.apiUrl, {
  requestMiddleware: async (request) => {
    const token = await auth.getAccessToken();
    if (!token) return request;
    const headers = new Headers(request.headers as HeadersInit | undefined);
    headers.set('authorization', `Bearer ${token}`);
    return { ...request, headers };
  },
  responseMiddleware: (response) => {
    if (statusOf(response) === 401) auth.onUnauthorized();
  },
});

/** Typed request: the result and variables types come from the generated document. */
export function gqlRequest<TData, TVariables extends Variables = Variables>(
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
): Promise<TData> {
  return gqlClient.request<TData>(document as RequestDocument, variables);
}
