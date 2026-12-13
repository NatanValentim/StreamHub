import crypto from 'node:crypto';

/** Generates a random OAuth `state` token for CSRF protection (research.md R1). */
export function generateState() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Builds the Twitch authorization URL (contracts/product-api.md → Fluxo de
 * autorização): Authorization Code Grant Flow, `response_type=code`.
 */
export function buildAuthorizeUrl({ authorizeUrl, clientId, redirectUri, scope, state }) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope,
    state,
  });

  return `${authorizeUrl}?${params.toString()}`;
}

/** Parses the OAuth callback query string into `code`/`error`/`state`. */
export function parseCallback(search) {
  const params = new URLSearchParams(search);

  return {
    code: params.get('code'),
    error: params.get('error'),
    state: params.get('state'),
  };
}
