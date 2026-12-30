# Local Leaderboard Sync Relay

Localhost-only Node.js relay (`http://127.0.0.1:4177`) that keeps `LEADERBOARD_SYNC_SECRET` off the Chrome Extension and forwards validated leaderboard snapshots to your configured destination API.

## Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Open `.env` and set `LEADERBOARD_SYNC_SECRET` to match your Render environment variable.
   *(Never commit `.env` or paste the secret into `chrome-extension/` files.)*
3. Start the relay (requires Node.js 18+):
   ```bash
   npm start
   ```

## Changing Destination URL or API Paths Later

No Chrome Extension rebuild is required! Just edit `local-sync-relay/.env`:
- `DESTINATION_BASE_URL` — new destination domain (must use `https://` for remote hosts)
- `DESTINATION_SYNC_PATH` — sync POST endpoint path (must start with `/`)
- `DESTINATION_STATUS_PATH` — status GET endpoint path (must start with `/`)
- `LEADERBOARD_SYNC_SECRET` — rotate secret anytime

Restart `npm start` after editing `.env`.

## Endpoints

- `GET /health` — local relay status (never returns secret)
- `GET /status` — read-only destination status proxy
- `POST /relay/sync` — validates, deduplicates, throttles, injects `Authorization: Bearer <LEADERBOARD_SYNC_SECRET>`, and forwards to the destination API
