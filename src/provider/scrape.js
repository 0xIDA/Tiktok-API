// Public-profile scraper adapter.
// Fetches https://www.tiktok.com/@{username}, parses the embedded JSON
// (__UNIVERSAL_DATA_FOR_REHYDRATION__ with SIGI_STATE fallback),
// and extracts the userInfo object.

import { fetchWithLimits } from '../utils/fetch.js';

const TIKTOK_PROFILE_URL = (username) => `https://www.tiktok.com/@${username}`;

// Typed errors so the handler can map them to specific HTTP status codes.
export class UserNotFoundError extends Error {
  constructor(username) {
    super(`User "@${username}" was not found.`);
    this.name = 'UserNotFoundError';
  }
}

export class BlockedError extends Error {
  constructor() {
    super('TikTok returned an anti-bot or captcha page. Public scraping may be temporarily blocked.');
    this.name = 'BlockedError';
  }
}

export class ParseError extends Error {
  constructor(detail) {
    super(`Failed to parse TikTok profile data: ${detail}`);
    this.name = 'ParseError';
  }
}

/**
 * Scrape a TikTok public profile page and extract userInfo.
 * @param {string} username - validated username (no leading @)
 * @param {object} env - environment variables
 * @returns {Promise<{ user: object, stats: object }>} raw TikTok userInfo
 * @throws {UserNotFoundError|BlockedError|ParseError}
 */
const UNIVERSAL_MARKER = '__UNIVERSAL_DATA_FOR_REHYDRATION__';
const SIGI_MARKER = 'SIGI_STATE';

// Specific anti-bot / captcha indicators (avoid generic words like "verify"
// which appear in normal TikTok HTML via "isVerified", "verified", etc.).
const ANTI_BOT_PATTERNS = [
  'captcha_container',
  'captcha-verify',
  'tcaptcha',
  'secsdk',
  'px-captcha',
  'Are you a robot',
  '__INTERSTITIAL__',
];

export async function scrapeUser(username, env = {}) {
  const html = await fetchWithLimits(TIKTOK_PROFILE_URL(username), {
    userAgent: env.USER_AGENT || undefined,
  });

  const hasUniversal = html.includes(UNIVERSAL_MARKER);
  const hasSigi = html.includes(SIGI_MARKER);

  // If neither embedded-JSON marker is present, the page is likely a
  // captcha / anti-bot wall rather than a real profile page.
  if (!hasUniversal && !hasSigi) {
    if (ANTI_BOT_PATTERNS.some((p) => html.includes(p))) {
      throw new BlockedError();
    }
    throw new ParseError('No embedded profile data found in page HTML.');
  }

  // --- Strategy 1: __UNIVERSAL_DATA_FOR_REHYDRATION__ (current TikTok format) ---
  let userInfo = extractFromUniversalData(html);

  // --- Strategy 2: SIGI_STATE (older format fallback) ---
  if (!userInfo) {
    userInfo = extractFromSigiState(html);
  }

  if (!userInfo) {
    // The embedded JSON marker was present but we couldn't extract userInfo.
    // This usually means the user doesn't exist (TikTok returns a page with
    // rehydration data but no user profile, often with a statusCode).
    if (hasUniversal && html.includes('"statusCode"')) {
      throw new UserNotFoundError(username);
    }
    throw new ParseError('Embedded JSON found but userInfo could not be extracted.');
  }

  // TikTok sometimes returns a valid JSON structure but with empty user data
  // when the profile doesn't exist.
  if (!userInfo.user || !userInfo.user.uniqueId) {
    throw new UserNotFoundError(username);
  }

  return userInfo;
}

/**
 * Extract userInfo from __UNIVERSAL_DATA_FOR_REHYDRATION__ script block.
 * @param {string} html
 * @returns {{ user: object, stats: object } | null}
 */
function extractFromUniversalData(html) {
  const marker = '"webapp.user-detail"';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;

  // Find the enclosing userInfo object after the marker.
  const userInfoStart = html.indexOf('"userInfo"', idx);
  if (userInfoStart === -1) return null;

  // Extract the userInfo object by brace matching.
  const objStart = html.indexOf('{', userInfoStart);
  if (objStart === -1) return null;

  const extracted = extractBracedObject(html, objStart);
  if (!extracted) return null;

  try {
    return JSON.parse(extracted);
  } catch {
    return null;
  }
}

/**
 * Extract userInfo from SIGI_STATE script block (older TikTok format).
 * @param {string} html
 * @returns {{ user: object, stats: object } | null}
 */
function extractFromSigiState(html) {
  const marker = 'SIGI_STATE';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;

  // SIGI_STATE is typically assigned as a JSON object in a script tag.
  const objStart = html.indexOf('{', idx);
  if (objStart === -1) return null;

  const extracted = extractBracedObject(html, objStart);
  if (!extracted) return null;

  try {
    const sigi = JSON.parse(extracted);
    // In SIGI_STATE, user data lives at UserModule.users[username].
    const userModule = sigi?.UserModule;
    if (userModule?.users) {
      const users = userModule.users;
      const key = Object.keys(users)[0];
      if (key && users[key]) {
        const user = users[key];
        const stats = userModule.stats?.[key] || {};
        return { user, stats };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Extract a balanced brace-delimited JSON object starting at position `start`.
 * @param {string} text
 * @param {number} start - index of the opening '{'
 * @returns {string | null} the raw JSON string, or null if unbalanced
 */
function extractBracedObject(text, start) {
  if (text[start] !== '{') return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return null;
}
