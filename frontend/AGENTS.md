# Frontend agent notes

## Project context

This is the standalone Encore fan-network frontend: TanStack Start, React 19, plain JavaScript, Vite, and Cloudflare Workers. It is a standalone app; do not reintroduce platform-specific SDKs or virtual modules.

Start with `README.md` for commands and `task.md` for the integration plan.

## Key files

- `src/routes/__root.jsx` — HTML document and `WalletProvider`.
- `src/routes/*.jsx` — file-based pages.
- `src/lib/WalletContext.jsx` — Concordium browser-wallet session, account, chain, and provider.
- `src/lib/verifierClient.js` — verifier backend HTTP client.
- `src/lib/useFanVerification.js` — Concordium ID proof flow and `isVerifiedFan` state.
- `src/lib/contracts.js` — browser gRPC-web registry reads.
- `src/lib/faucet.js` — testnet CCD faucet client.
- `src/components/fan/NetworkSwitchButton.jsx` — guided wallet network switch with automatic chain detection.
- `src/lib/clubs.js`, `events.js`, `club-content.js` — local demo data. Keep off-chain.
- `src/components/fan/` — fan-facing UI.
- `src/components/ui/` — shadcn/ui kit.
- `src/server.js` — Cloudflare Worker entry.
- `src/start.js` — TanStack Start instance.
- `vite.config.js` — Cloudflare, TanStack Start, and React plugins.
- `public/` — local artwork and static assets.

## Conventions

- JavaScript and JSX only. Do not add `.ts` or `.tsx` files.
- Never edit `src/routeTree.gen.ts`; it is generated.
- Read browser state (`window`, `localStorage`) only in effects or event handlers, never during render.
- Keep the server and first client render identical.
- Do not put signer tokens, verifier secrets, or private keys in the frontend.
- Contract writes must go through the user's wallet. The signer service is backend-only.
- Keep social/feed data off-chain unless there is a deliberate indexing design.
- Run `npm run lint` and `npm run build` before finishing changes.

## Integration plan

`task.md` contains the page-to-contract map, verification flows, contract addresses, and phased implementation order. Do not start wallet, identity, or contract wiring until the relevant phase is approved.
