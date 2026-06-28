// Username validation at the boundary.
// TikTok usernames: lowercase letters, digits, underscore, dot. 2-24 chars.
const USERNAME_RE = /^[a-z0-9_.]{2,24}$/;

/**
 * Validate a raw username string from the request.
 * Strips an optional leading '@', lowercases, and checks against the regex.
 * @param {string} raw
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function validateUsername(raw) {
  if (raw === undefined || raw === null || typeof raw !== 'string') {
    return { ok: false, error: 'Username is required.' };
  }

  let value = raw.trim();

  // Strip an optional leading '@'.
  if (value.startsWith('@')) {
    value = value.slice(1);
  }

  if (value.length === 0) {
    return { ok: false, error: 'Username cannot be empty.' };
  }

  if (!USERNAME_RE.test(value)) {
    return {
      ok: false,
      error:
        'Username must be 2-24 characters and contain only lowercase letters, numbers, underscores, and dots.',
    };
  }

  return { ok: true, value };
}
