// Bare Node HTTP server — entry point for Docker, Nginx reverse proxy, and local dev.
// Uses only the built-in `http` module. No framework dependencies.
// Run with: node server.js  (or: npm start)

import { createServer } from 'node:http';
import { handle } from './src/index.js';

const PORT = Number(process.env.PORT) || 3000;

const server = createServer(async (req, res) => {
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
  res.writeHead(result.status);
  if (result.body) {
    res.end(result.body);
  } else {
    res.end();
  }
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`TikTok User Info API listening on http://localhost:${PORT}`);
  // eslint-disable-next-line no-console
  console.log(`  GET /api/user?username=<uname>`);
});
