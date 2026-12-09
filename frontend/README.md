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

## Configuration

Copy `.env.example` to `.env` and adjust it for the target network. The verifier
client uses `/verifier` in dev, which Vite proxies to `http://127.0.0.1:8088`.
Set `VITE_VERIFIER_API_URL` when the backend is on another origin.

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
