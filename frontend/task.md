# Frontend integration plan

Status: Phases 1-3 complete (Base44 removal, wallet connection, fan verification).

## 1. Goal

Turn `frontend/` from a Base44-hosted demo into a standalone Concordium fan-network frontend with:

- No Base44 SDK, plugin, auth, config, or hosted assets.
- Wallet-first sessions instead of email/password auth.
- Concordium ID verification for fans.
- Web3 ID credentials for club managers, staff, and role-based access.
- ZK proof requests handled by the wallet and verified by the existing backend.
- A clear page-to-contract map for Registry, Membership, Ticketing, and Store.

The current app is mostly static: `clubs.js`, `events.js`, and `club-content.js` hold demo data, while membership joins, ticket checkout, posts, rewards, and discussions are local UI state. Removing Base44 will not break those screens because they do not read Base44 entities. The main Base44 dependency is authentication and hosting plumbing.

## 2. What "remove Base44" means

### Delete or replace

| Area | Current | Replacement |
|---|---|---|
| SDK | `@base44/sdk` in `package.json` | Remove |
| Vite plugin | `@base44/vite-plugin` and `base44()` in `vite.config.js` | Remove; keep `cloudflare`, `tanstackStart`, `react` |
| Base44 scripts | `Base44Scripts` from `base44:document` in `__root.jsx` | Remove |
| Base44 config | `base44/config.jsonc`, `base44/entities/User.jsonc` | Delete directory |
| Browser client | `src/api/base44Client.js` | Delete |
| Server auth | `src/lib/auth-middleware.js` | Delete |
| Error reporting | `src/lib/error-capture.js`, `error-capture.server.js`, Base44 logic in `src/server.js` | Replace with plain TanStack Start server |
| Auth state | `src/lib/AuthContext.jsx` | Replace with `WalletContext.jsx` |
| Auth helpers | `authMfa.js`, `authMfaFlow.js`, `authReturnTo.js`, `app-params.js` | Delete |
| Auth UI | `src/components/auth/*` | Delete |
| Auth routes | `login`, `register`, `forgot-password`, `reset-password`, `mfa` | Delete or repurpose `/login` as `/connect` |
| AI gateway | `src/lib/ai.server.js` | Delete unless a separate AI backend is added |
| Brand images | `media.base44.com` URLs in `brand.js` | Rehost locally or use placeholders |
| Image helpers | Base44 media rewrite logic in `components/ui/image*` | Simplify to normal image rendering |
| Docs | Base44-specific `AGENTS.md`, `README.md`, `CLAUDE.md` | Rewrite for the standalone app |
| Worker name | `base44-tanstack-app` in `wrangler.jsonc` | Rename to `encore-frontend` or similar |

### Keep

- TanStack Start, TanStack Router, TanStack Query.
- Cloudflare Vite plugin and `src/server.js` as the Worker entry.
- shadcn/ui components.
- `clubs.js`, `events.js`, `club-content.js` as temporary demo data.
- The existing visual design.

### New dependencies

Recommended:

```text
@concordium/browser-wallet-api-helpers
@concordium/web-sdk
```

Optional later:

```text
@concordium/verification-web-ui
```

The browser wallet API gives `connect`, `requestAccounts`, `requestIdProof`, `requestVerifiablePresentation`, `sendTransaction`, and `sendSponsoredTransaction`.

## 3. Target architecture

```text
Browser wallet
  ├─ account connection
  ├─ Concordium ID proof
  ├─ Web3 ID presentation
  └─ contract transactions
        │
        ▼
Frontend (TanStack Start)
  ├─ wallet session context
  ├─ verifier API client
  ├─ contract read helpers
  └─ contract write helpers
        │
        ├──────────────► Verifier backend :8088
        │                  └─ signer service
        │                       └─ FanRegistry
        │
        └──────────────► Concordium node / indexer
                           ├─ FanRegistry 13291
                           ├─ FanMembership 13295
                           ├─ FanTicketing 13296
                           └─ FanStore 13297
```

Important: the frontend must never hold the signer token or signer key. Only the verifier backend calls the signer.

### Environment configuration

Proposed `.env.example`:

```text
VITE_CONCORDIUM_NETWORK=testnet
VITE_CONCORDIUM_NODE=https://grpc.testnet.concordium.com
VITE_VERIFIER_API_URL=http://127.0.0.1:8088
VITE_FAN_REGISTRY=13291
VITE_FAN_MEMBERSHIP=13295
VITE_FAN_TICKETING=13296
VITE_FAN_STORE=13297
```

## 4. Page-by-page integration map

### `/` - Explore clubs

Current: search, filters, club cards, event strip.

Add:

- Wallet connect state in the header.
- Optional fan verification badge after connection.
- Read `FanRegistry.isVerifiedFan(account)`.
- Read `FanRegistry.getProfile` / `isVerifiedProfile` for club verification badges.
- No write transactions on this page.

### `/feed` - Fan feed

Current: local posts and composer.

Add:

- Gate posting and member-only posts on:
  - `FanRegistry.isVerifiedFan(account)`
  - `FanMembership.hasAccess(fan, profile_id, min_tier)`
- Keep posts off-chain until a feed backend exists.
- Do not put feed content on-chain.

### `/events` - Ticket marketplace

Current: static event list.

Add:

- Read events from `FanTicketing.getEvent(event_id)`.
- Read fan purchase count from `FanTicketing.getFanEventCount(fan, event_id)`.
- Buy flow:
  - `FanTicketing.buyTickets(event_id, quantity)` payable.
  - `FanTicketing.buyTicketsFor(fan, event_id, quantity)` payable.
- Resale flow:
  - `FanTicketing.resellTicket(ticket_id, price)`.
  - `FanTicketing.buyResale(ticket_id)` payable.
- Creator/admin flow later:
  - `createEvent`, `cancelEvent`, `settleEvent`, `scanTicket`, `withdrawFees`.

### `/club/$clubId` - Club page

Current: club header, membership panel, feed, exclusives, tickets, rewards, discussions.

Add:

| UI area | Contract / API |
|---|---|
| Club verification badge | `FanRegistry.getProfileByOwner`, `getProfile`, `isVerifiedProfile` |
| Membership tiers | `FanMembership.getTier(profile_id, tier)` |
| Join membership | `FanMembership.subscribe(profile_id, tier, auto_renew)` payable |
| Cancel membership | `FanMembership.cancel(profile_id)` |
| Membership status | `FanMembership.getSubscription(fan, profile_id)`, `hasAccess(fan, profile_id, min_tier)` |
| Locked exclusives | `hasAccess` + optional Web3 ID credential check |
| Tickets | `FanTicketing.getEvent`, `buyTickets`, `buyTicketsFor` |
| Merch | `FanStore.getDrop`, `buyPhysical`, `buyCollectible` |
| Rewards | Off-chain loyalty service initially; later fan token / PLT |
| Discussions | Off-chain backend, gated by `isVerifiedFan` + `hasAccess` |

The club page is the main fan conversion page and should be implemented before creator/admin pages.

### `/wallet` or `/connect` - Wallet and identity

Replace the current email login page with a wallet page:

- Detect Concordium browser wallet.
- `requestAccounts()` or `connect()`.
- Show account address, network, and connection state.
- Show fan verification status.
- Button: "Verify with Concordium ID".
- Button: "Prove club manager credential" when the connected account is a creator/manager.
- Disconnect locally.

### `/studio` - Creator / club dashboard

New page, wallet-gated by `FanRegistry.isApprovedCreator(issuer, creator)` and `getProfileByOwner`.

Actions:

- `FanRegistry.createProfile(issuer, name, kind, metadata_url)`.
- `FanRegistry.updateProfile(name, metadata_url)`.
- `FanMembership.setTier(...)`.
- `FanTicketing.createEvent(...)`.
- `FanStore.createDrop(...)`.
- `FanStore.setTierDiscount(...)`.
- `withdrawFees` on each contract where the caller is admin.

### `/issuer` - Issuer dashboard

New page, wallet-gated by `FanRegistry.getIssuer(account)`.

Actions:

- `applyIssuer(name, metadata_url)`.
- `approveCreator(creator)`.
- `revokeCreator(creator)`.
- `attestProfile(profile_id, expires_at)`.
- `revokeProfile(profile_id)`.

### `/admin` - Platform admin

New page, wallet-gated by `FanRegistry.getAdmin()`.

Actions:

- `approveIssuer`, `revokeIssuer`.
- `addVerifier`, `removeVerifier`.
- `revokeFanVerification`.
- `withdrawFees` on Membership, Ticketing, and Store.

## 5. Verification flows

### A. Wallet connect

```text
Click Connect
  → detect window.concordium
  → requestAccounts()
  → read selected chain
  → check expected testnet/mainnet
  → store account in WalletContext
  → render connected state
```

No backend call is required for connection.

### B. Fan verification with Concordium ID

```text
Connected wallet
  → POST /v1/verification/requests
      { account, purpose: "fan" }
  → receive challenge + statement
  → wallet.requestIdProof(account, statement, challenge)
      or requestVerifiablePresentation for the Web3 ID path
  → POST /v1/verification/requests/{id}/verify
      { presentation }
  → backend verifies with Concordium verifier
  → backend calls signer
  → signer calls FanRegistry.recordFanVerification
  → frontend polls GET /v1/verification/requests/{id}
  → read FanRegistry.isVerifiedFan(account)
```

Use Concordium ID for age and jurisdiction proofs. The frontend never receives date of birth, country, or documents.

### C. Club manager verification with Web3 ID

```text
Connected creator wallet
  → POST /v1/verification/requests
      { account, purpose: "club_manager", profile_id }
  → receive challenge + manager statement
  → wallet.requestVerifiablePresentation(challenge, credentialStatements)
  → POST /v1/verification/requests/{id}/verify
  → backend checks IDP credential + approved Web3 ID issuer
  → signer calls FanRegistry.attestProfile
  → frontend reads FanRegistry.isVerifiedProfile(profile_id)
```

This is the flow already implemented in the signer. The frontend still needs the real wallet presentation wiring.

### D. ZK verification boundary

- Wallet generates the proof.
- Backend verifies the proof and binds it to the account.
- Signer records only the yes/no result and expiry.
- Frontend displays status only.
- No PII and no raw proof are stored in the frontend.

## 6. Contract-to-page matrix

| Contract | Address | Read entrypoints | Write entrypoints | Pages |
|---|---|---|---|---|
| `FanRegistry` | `13291/0` | `getIssuer`, `getProfile`, `getProfileByOwner`, `isVerifiedProfile`, `isVerifiedFan`, `isApprovedCreator`, `getAdmin` | `applyIssuer`, `approveIssuer`, `approveCreator`, `createProfile`, `updateProfile`, `attestProfile`, `revokeProfile`, `recordFanVerification` | Explore, Club, Wallet, Issuer, Admin |
| `FanMembership` | `13295/0` | `getTier`, `getSubscription`, `hasAccess`, `getMembershipToken` | `setTier`, `subscribe`, `grantSubscription`, `cancel`, `withdrawFees` | Club, Studio, Admin |
| `FanTicketing` | `13296/0` | `getEvent`, `getTicket`, `getListing`, `getFanEventCount` | `createEvent`, `buyTickets`, `buyTicketsFor`, `resellTicket`, `buyResale`, `scanTicket`, `refundTicket`, `cancelEvent`, `settleEvent` | Events, Club, Studio |
| `FanStore` | `13297/0` | `getDrop`, `getOrder`, `getCollectible`, `getTierDiscount` | `createDrop`, `setTierDiscount`, `buyPhysical`, `buyCollectible`, `refundOrder`, `refundCollectible`, `cancelDrop`, `settleDrop` | Club, Studio |

Contract writes will use:

```text
sendTransaction(
  account,
  AccountTransactionType.Update,
  {
    amount,
    address: { index, subindex },
    receiveName: "FanMembership.subscribe",
    maxContractExecutionEnergy
  },
  parameters,
  { type: "module", value: schemaBase64 }
)
```

Each deployed module contains a `concordium-schema` custom section. The plan is to extract those schemas from the existing `.wasm.v1` files and ship them as base64 constants in the frontend, so wallet parameter encoding and transaction previews work without a separate schema service.

## 7. Implementation phases

### Phase 0 - Plan approval

- Confirm wallet-only auth.
- Confirm browser gRPC reads vs backend indexer.
- Confirm first build slice: fan journey or creator/admin tools.

### Phase 1 - Remove Base44, keep UI working

- Remove Base44 dependencies, plugin, config, auth files, auth routes, and hosted media references.
- Replace `AuthContext` with a temporary local wallet context.
- Simplify `server.js` and `start.js`.
- Rewrite `AGENTS.md` and `README.md`.
- Acceptance: `npm install && npm run build` succeeds with no Base44 imports.

### Phase 2 - Wallet connection (complete)

- Add `WalletContext`, `WalletPill`, `/connect`.
- Detect browser wallet, request accounts, show account/network.
- Add disconnect.
- Acceptance: connect/disconnect works against testnet wallet.
- Implemented in `src/lib/WalletContext.jsx`, `src/routes/connect.jsx`, and the wallet links in `SignInPill` and `Rail`. Account, chain, and account-change events are wired. Verified with an injected mock provider.
- Added a `Switch to testnet` action that calls a wallet network-switch API when available, otherwise opens a guided dialog and detects the chain change automatically.
- Added a testnet CCD faucet action on `/connect` that calls the wallet-proxy `testnetGTUDrop` endpoint for the connected account.

### Phase 3 - Fan verification (complete)

- Add verifier API client.
- Add "Verify with Concordium ID" flow.
- Poll request status.
- Read `isVerifiedFan`.
- Acceptance: verified fan appears on-chain; rejected proof shows a useful error.
- Implemented in `src/lib/verifierClient.js`, `src/lib/useFanVerification.js`,
  `src/lib/contracts.js`, and `src/components/fan/FanVerificationCard.jsx`.
  The dev server proxies `/verifier` to `http://127.0.0.1:8088`.
- Verified request creation, wallet presentation handoff, backend rejection, and
  the recorded path with a local verifier. Browser gRPC-web reads
  `FanRegistry.isVerifiedFan` from `https://grpc.testnet.concordium.com:20000`.
- Live acceptance with a real wallet proof is still pending. The local backend is
  running with the `file` recorder, so a recorded proof does not write on chain
  until `FAN_VERIFIER_RECORDER=http` and the signer service are configured.

### Phase 4 - Club and membership reads/writes

- Add contract read helpers.
- Replace club verification badges and membership panel with on-chain reads.
- Implement `subscribe` and `cancel`.
- Acceptance: membership purchase changes `hasAccess` and shows the badge.

### Phase 5 - Ticketing and store

- Wire event/drop reads.
- Implement buy, resale, refund, and collectible flows.
- Add transaction pending/finalized states.
- Acceptance: a testnet ticket purchase and merch purchase finalize and update the UI.

### Phase 6 - Creator, issuer, and admin pages

- Add `/studio`, `/issuer`, `/admin`.
- Gate by on-chain roles.
- Add profile creation, tier/event/drop creation, and attestation.
- Acceptance: role-gated actions work only for approved accounts.

### Phase 7 - Hardening

- Add sponsored transactions for onboarding.
- Add an indexer or backend read API if browser gRPC is too slow.
- Add tests for parameter encoding and role gates.
- Add error, empty, pending, and rejected states.
- Update docs with the final page/contract map.

## 8. Open questions before coding

1. **Auth model:** wallet-only, or keep optional email profiles for social features?
   Recommendation: wallet-only for on-chain roles; add a separate off-chain profile service later if the feed needs it.

2. **Reads:** browser gRPC or backend indexer?
   Recommendation: browser gRPC for the first fan journey; move to an indexer once event and drop lists grow.

3. **First slice:** fan journey (`/`, `/club`, `/events`, `/wallet`) or creator/admin tooling?
   Recommendation: fan journey first, because it exercises wallet connect, Concordium ID, membership, and ticketing.

4. **Base44 images:** rehost the two hero images locally, or replace them with placeholders?
   Recommendation: rehost locally so the frontend has no Base44 network dependency.

5. **Payments:** CCD only for the first pass, or add fiat relayer and PLT support?
   Recommendation: CCD first; keep `grantSubscription` and payment-token abstraction for the fiat/PLT phase.
