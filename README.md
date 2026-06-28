<div align="center">

# TikTok User Info API

A simple, open-source API to fetch TikTok user profile info by username.
No auth. No API keys. No third-party services. Pure scraping.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-green.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-blue.svg)](#)

**Deploy anywhere:** Vercel · Netlify · Cloudflare Workers · Docker · Nginx · Local

</div>

---

## Endpoint

```
GET /api/user?username=<uname>
```

### Response

```json
{
  "username": "google",
  "displayName": "Google",
  "profilePictureUrl": "https://p16-sign-va.tiktokcdn.com/...",
  "createdAt": "2021-04-09T12:45:20.000Z",
  "lastModifiedAt": null,
  "secUid": "MS4wLjABAAAABqImMisT8O3jtr2Ufg4t7wTYypL4...",
  "followingCount": 4,
  "followerCount": 3600000,
  "isVerified": true,
  "isPrivate": false,
  "bio": "Here to help",
  "signature": "Here to help"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `username` | string | TikTok handle |
| `displayName` | string | Display name |
| `profilePictureUrl` | string \| null | Profile picture URL |
| `createdAt` | string \| null | Account creation date (ISO 8601) |
| `lastModifiedAt` | null | Not available via public scraping |
| `secUid` | string \| null | TikTok secure user ID |
| `followingCount` | number \| null | Following count |
| `followerCount` | number \| null | Follower count |
| `isVerified` | boolean | Verified badge |
| `isPrivate` | boolean | Private account flag |
| `bio` | string \| null | Bio text (alias of `signature`) |
| `signature` | string \| null | Bio text |

### Error Responses

| Status | Error | Cause |
|--------|-------|-------|
| 400 | `invalid_username` | Username fails validation |
| 404 | `not_found` | User does not exist |
| 405 | `method_not_allowed` | Non-GET request |
| 422 | `missing_param` | `username` query param omitted |
| 502 | `blocked` | TikTok anti-bot/captcha page |
| 502 | `scrape_failed` | Could not parse profile data |
| 504 | `timeout` | Upstream fetch timeout |

## Quick Start

```bash
git clone https://github.com/0xIDA/Tiktok-API.git
cd Tiktok-API
npm start

curl "http://localhost:3000/api/user?username=google"
```

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Port for bare Node server |
| `TIKTOK_PROVIDER` | `scrape` | Data provider |
| `USER_AGENT` | Chrome UA | User-Agent for TikTok requests |
| `ALLOWED_ORIGINS` | `*` | CORS allowed origins |

```bash
cp .env.example .env
```

## Deployment

### Vercel

```bash
npm i -g vercel && vercel
```

### Netlify

```bash
npm i -g netlify-cli && netlify deploy
```

### Cloudflare Workers

```bash
npm i -g wrangler && wrangler deploy
```

### Docker

```bash
docker build -t tiktok-user-info-api .
docker run -p 3000:3000 tiktok-user-info-api
```

### Nginx

```bash
node server.js &
sudo cp nginx.conf /etc/nginx/sites-available/tiktok-api
sudo ln -s /etc/nginx/sites-available/tiktok-api /etc/nginx/sites-enabled/
sudo nginx -s reload
```

### Local

```bash
npm start    # production
npm run dev  # auto-reload (Node 18+)
```

## How It Works

1. Validates the username (`^[a-z0-9_.]{2,24}$`)
2. Fetches `https://www.tiktok.com/@{username}` with UA, timeout, and size cap
3. Parses the embedded `__UNIVERSAL_DATA_FOR_REHYDRATION__` JSON (with `SIGI_STATE` fallback)
4. Extracts `userInfo`, normalizes to the output schema, returns JSON with CORS headers

The core handler (`src/index.js`) is framework-agnostic. Each platform adapter is a thin wrapper that converts between platform-native request/response shapes and the handler contract.

## Project Structure

```
src/
  index.js              # core handler — pure, no framework
  schema.js             # field definitions / normalization
  provider/
    index.js            # picks provider from env
    scrape.js           # public-profile scraper adapter
  utils/
    fetch.js            # fetch wrapper: UA + timeout + size cap
    validate.js         # username validation
api/vercel.js           # Vercel serverless wrapper
netlify/functions/user.js  # Netlify function
worker/index.js         # Cloudflare Workers handler
server.js               # bare Node http server
```

## Limitations

**Not affiliated with TikTok.**

- **`createdAt`** is inconsistent via public scraping (sometimes 0 or absent)
- **`lastModifiedAt`** is always `null` (not exposed publicly)
- **Anti-bot blocking** may cause `502` errors; try adjusting `USER_AGENT`
- **Rate limits** — respect TikTok's infrastructure
- **Terms of Service** — review TikTok's ToS before deploying

## Author

**0xIDA** — [GitHub](https://github.com/0xIDA)

## License

[MIT](LICENSE) — Copyright (c) 2026 0xIDA
