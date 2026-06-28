// Provider registry: picks a provider from the TIKTOK_PROVIDER env var.
// Currently only "scrape" is supported. Designed so a future RapidAPI provider
// could be added without touching the core handler.

import { scrapeUser } from './scrape.js';

/**
 * Get a provider function based on env config.
 * @param {object} env - environment variables (e.g. process.env)
 * @returns {(username: string) => Promise<object>} provider function that returns raw userInfo
 */
export function getProvider(env = {}) {
  const name = (env.TIKTOK_PROVIDER || 'scrape').toLowerCase();

  switch (name) {
    case 'scrape':
      return (username) => scrapeUser(username, env);
    default:
      throw new Error(`Unknown TIKTOK_PROVIDER: "${name}"`);
  }
}
