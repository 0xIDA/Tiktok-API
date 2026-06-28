// Core handler: framework-agnostic request handler.
// Input:  { method, url, headers }  where `url` is a URL instance with query params.
// Output: { status, headers, body } where body is a JSON string.
//
// This module never imports a framework. Platform adapters convert their native
// request shape into the input contract and the output back into a native response.

import { validateUsername } from './utils/validate.js';
import { getProvider } from './provider/index.js';
import { normalizeUser } from './schema.js';
import {
  FetchTimeoutError,
  FetchSizeError,
  FetchStatusError,
} from './utils/fetch.js';
import {
  UserNotFoundError,
  BlockedError,
  ParseError,
} from './provider/scrape.js';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };

/**
 * Build CORS headers from ALLOWED_ORIGINS env var.
 * @param {object} env
 * @param {string} [requestOrigin]
 * @returns {object}
 */
function corsHeaders(env, requestOrigin) {
  const allowed = (env.ALLOWED_ORIGINS || '*').trim();
  const origins = allowed
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  let allowOrigin = '*';
  if (origins.length === 1 && origins[0] !== '*') {
    // Specific origin configured — echo it if it matches the request.
    allowOrigin = origins[0];
  } else if (origins.length > 1) {
    // Multiple origins — echo the request origin if it's in the list.
    allowOrigin = requestOrigin && origins.includes(requestOrigin)
      ? requestOrigin
      : origins[0];
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

/**
 * Build a JSON response object.
 * @param {number} status
 * {object} payload
 * @param {object} [extraHeaders]
 * @returns {{ status: number, headers: object, body: string }}
 */
function jsonResponse(status, payload, extraHeaders = {}) {
  return {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
    body: JSON.stringify(payload),
  };
}

/**
 * Core request handler.
 * @param {{ method: string, url: URL, headers: object }} request
 * @param {object} [env] - environment variables (defaults to process.env)
 * @returns {Promise<{ status: number, headers: object, body: string }>}
 */
export async function handle(request, env = process.env) {
  const cors = corsHeaders(env, request.headers?.get?.('origin'));

  // Handle CORS preflight.
  if (request.method === 'OPTIONS') {
    return { status: 204, headers: cors, body: '' };
  }

  // Only GET is supported.
  if (request.method !== 'GET') {
    return jsonResponse(405, { error: 'method_not_allowed', message: 'Only GET is supported.' }, cors);
  }

  // Only /api/user is routed.
  if (request.url.pathname !== '/api/user') {
    return jsonResponse(404, { error: 'not_found', message: 'Unknown route. Use GET /api/user?username=<uname>.' }, cors);
  }

  // Extract username from query params.
  const rawUsername = request.url.searchParams.get('username');
  if (!rawUsername) {
    return jsonResponse(422, { error: 'missing_param', message: 'The "username" query parameter is required.' }, cors);
  }

  // Validate username at the boundary.
  const result = validateUsername(rawUsername);
  if (!result.ok) {
    return jsonResponse(400, { error: 'invalid_username', message: result.error }, cors);
  }

  // Get the provider and fetch the profile.
  let provider;
  try {
    provider = getProvider(env);
  } catch {
    return jsonResponse(500, { error: 'provider_error', message: 'The configured data provider is unavailable.' }, cors);
  }

  try {
    const rawUserInfo = await provider(result.value);
    const profile = normalizeUser(rawUserInfo);

    if (!profile) {
      return jsonResponse(404, { error: 'not_found', message: `User "@${result.value}" was not found.` }, cors);
    }

    return jsonResponse(200, profile, cors);
  } catch (err) {
    return handleError(err, result.value, cors);
  }
}

/**
 * Map typed errors to HTTP responses.
 * @param {Error} err
 * @param {string} username
 * @param {object} cors
 * @returns {{ status: number, headers: object, body: string }}
 */
function handleError(err, username, cors) {
  if (err instanceof UserNotFoundError) {
    return jsonResponse(404, { error: 'not_found', message: err.message }, cors);
  }

  if (err instanceof BlockedError) {
    return jsonResponse(502, { error: 'blocked', message: err.message }, cors);
  }

  if (err instanceof ParseError) {
    return jsonResponse(502, { error: 'scrape_failed', message: err.message }, cors);
  }

  if (err instanceof FetchTimeoutError) {
    return jsonResponse(504, { error: 'timeout', message: err.message }, cors);
  }

  if (err instanceof FetchSizeError) {
    return jsonResponse(502, { error: 'response_too_large', message: err.message }, cors);
  }

  if (err instanceof FetchStatusError) {
    if (err.status === 404) {
      return jsonResponse(404, { error: 'not_found', message: `User "@${username}" was not found.` }, cors);
    }
    return jsonResponse(502, { error: 'upstream_error', message: err.message }, cors);
  }

  // Don't leak internal error details.
  return jsonResponse(500, { error: 'internal_error', message: 'An unexpected error occurred.' }, cors);
}
