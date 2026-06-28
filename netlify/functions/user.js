// Netlify function adapter.
// Wraps the framework-agnostic core handler for the Netlify Functions runtime.

import { handle } from '../../src/index.js';

/**
 * @param {object} event - Netlify event
 * @param {string} event.httpMethod
 * @param {string} event.path
 * @param {string} event.rawQuery
 * @param {object} event.headers
 * @returns {Promise<{ statusCode: number, headers: object, body: string }>}
 */
export async function handler(event) {
  const url = new URL(event.path, 'http://localhost');
  if (event.rawQuery) {
    url.search = event.rawQuery;
  }

  const result = await handle({
    method: event.httpMethod,
    url,
    headers: {
      get: (name) => event.headers[name.toLowerCase()] || event.headers[name] || null,
    },
  });

  return {
    statusCode: result.status,
    headers: result.headers,
    body: result.body || '',
  };
}
