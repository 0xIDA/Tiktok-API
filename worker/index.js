// Cloudflare Workers adapter.
// Wraps the framework-agnostic core handler for the Cloudflare Workers runtime.

import { handle } from '../src/index.js';

export default {
  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async fetch(request) {
    const url = new URL(request.url);

    const result = await handle({
      method: request.method,
      url,
      headers: {
        get: (name) => request.headers.get(name),
      },
    });

    return new Response(result.body || null, {
      status: result.status,
      headers: result.headers,
    });
  },
};
