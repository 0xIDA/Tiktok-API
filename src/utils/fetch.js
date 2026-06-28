// Fetch wrapper: adds User-Agent, timeout (AbortController), and response size cap.
// Uses the global fetch available in Node 18+, Cloudflare Workers, Vercel, and Netlify runtimes.

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

const DEFAULT_TIMEOUT_MS = 10_000; // 10 seconds
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Fetch a URL with timeout and response-size cap.
 * @param {string} url
 * @param {object} [opts]
 * @param {string} [opts.userAgent]  - override User-Agent
 * @param {number} [opts.timeoutMs]  - abort after this many ms
 * @param {number} [opts.maxBytes]   - abort if response body exceeds this size
 * @param {object} [opts.headers]    - extra headers
 * @returns {Promise<string>} response body text
 */
export async function fetchWithLimits(url, opts = {}) {
  const userAgent = opts.userAgent || DEFAULT_UA;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(opts.headers || {}),
      },
    });
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new FetchTimeoutError(`Request timed out after ${timeoutMs}ms`);
    }
    throw err;
  }

  clearTimeout(timer);

  if (!res.ok) {
    throw new FetchStatusError(`Upstream returned ${res.status}`, res.status);
  }

  // Stream the body and enforce a size cap.
  const reader = res.body.getReader();
  let received = 0;
  const chunks = [];

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      controller.abort();
      throw new FetchSizeError(`Response exceeded ${maxBytes} bytes`);
    }
    chunks.push(value);
  }

  const buffer = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8').decode(buffer);
}

export class FetchTimeoutError extends Error {
  constructor(msg) {
    super(msg);
    this.name = 'FetchTimeoutError';
  }
}

export class FetchSizeError extends Error {
  constructor(msg) {
    super(msg);
    this.name = 'FetchSizeError';
  }
}

export class FetchStatusError extends Error {
  constructor(msg, status) {
    super(msg);
    this.name = 'FetchStatusError';
    this.status = status;
  }
}
