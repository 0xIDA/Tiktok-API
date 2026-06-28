// Vercel serverless function adapter.
// Wraps the framework-agnostic core handler for the Vercel Pages runtime.

import { handle } from '../src/index.js';

/**
 * @param {import('@vercel/node').VercelRequest} req
 * @param {import('@vercel/node').VercelResponse} res
 */
export default async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  const result = await handle({
    method: req.method,
    url,
    headers: {
      get: (name) => req.headers[name.toLowerCase()] || null,
    },
  });

  for (const [key, value] of Object.entries(result.headers)) {
    res.setHeader(key, value);
  }
  res.status(result.status);
  if (result.body) {
    res.send(result.body);
  } else {
    res.end();
  }
}
