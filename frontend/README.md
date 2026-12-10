# Encore frontend

Standalone fan-network frontend for the Concordium contracts in this repository.

## Stack

- TanStack Start (React 19, plain JavaScript)
- TanStack Router and TanStack Query
- Vite
- Cloudflare Workers via `@cloudflare/vite-plugin`
- shadcn/ui and Tailwind CSS

The app has no `index.html`; TanStack Start renders the document from `src/routes/__root.jsx`.

## Run locally

```bash
npm install
npm run dev
```

The dev server prints the local URL. To expose it on a specific port:

```bash
npm run dev -- --host 0.0.0.0 --port 12000
```

## Build

```bash
npm run build
```

This emits `dist/client`, `dist/server`, and the Cloudflare Worker configuration.

Deploy the generated Worker:

```bash
npx wrangler deploy -c dist/server/wrangler.json
```

Current deployment: <https://encore-frontend.vic-ezealor.workers.dev>  
D1 database: `encore-storage` (`fbd8fa10-9e4c-4e2c-80d8-120f336e7e4a`)

## Configuration

Copy `.env.example` to `.env` and adjust it for the target network. The verifier
client uses `/verifier` in dev, which Vite proxies to `http://127.0.0.1:8088`.
Set `VITE_VERIFIER_API_URL` when the backend is on another origin.

## Off-chain storage

The Worker exposes a small metadata store backed by D1 and, when enabled, R2.

| Route | Purpose |
|---|---|
| `GET /api/storage/health` | Check D1/R2 bindings and upload auth |
| `POST /api/storage/json` | Validate, hash, and store a JSON metadata object |
| `GET /api/storage/metadata/<type>/<sha256>.json` | Read immutable metadata |
| `GET /api/storage/objects?owner=&type=&limit=` | List metadata records |

`POST /api/storage/json` requires `Authorization: Bearer <STORAGE_UPLOAD_TOKEN>`
when that Worker secret is set. The token is server-side only. Never expose it
through a `VITE_` variable.

Request body:

```json
{
  "type": "profile",
  "owner": "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
  "value": {
    "version": 1,
    "type": "profile",
    "name": "Neon Drift",
    "handle": "@neondrift",
    "description": "Two DJs, one modular rig.",
    "links": {},
    "image": null
  }
}
```

The response contains the immutable `url` and `sha256`. Put the URL in the
contract's `metadata_url` field.

D1 is the active backend. R2 is not enabled on the current Cloudflare account.
Enable it at
<https://dash.cloudflare.com/d7ca6578c3a9869c05bf6d9a13581f70/r2/overview>,
create the bucket, then add the R2 binding from the comment in
`wrangler.jsonc`:

```bash
npx wrangler r2 bucket create encore-public --location weur
```

Smoke test:

```bash
STORAGE_UPLOAD_TOKEN=... npm run storage:smoke
```

## Current state

- Wallet connection and Concordium ID fan verification are implemented in
  `src/lib/WalletContext.jsx`, `src/lib/verifierClient.js`, and
  `src/lib/useFanVerification.js`.
- `/connect` shows wallet state, the Concordium ID proof flow, the
  on-chain `FanRegistry.isVerifiedFan` result, and a testnet CCD faucet action.
- Club, event, post, membership, reward, and discussion data is still local demo
  data in `src/lib/`.
- Contract writes are planned in `task.md`.
- The signer service must never be called from the frontend.

## Layout

```text
src/
  routes/              file-based pages
  components/fan/      fan-network UI
  components/ui/       shadcn/ui kit
  lib/                 data, wallet context, utilities
  server.js            TanStack Start Worker entry
  start.js             TanStack Start instance
public/                local artwork and static assets
task.md                integration plan and phase checklist
```
