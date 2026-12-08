# Contracts

## Status

| Contract | Status | Tests | Testnet |
|---|---|---|---|
| **FanRegistry** | Built and deployed | 11 passing | `13291` |
| **FanMembership** | Built and deployed with CIS-2 badge | 18 passing | `13295` (badge); `13292` (pre-badge) |
| **FanTicketing** | Built and deployed with CIS-2 badge | 13 passing | `13296` (badge); `13293` (pre-badge) |
| **FanStore** | Built and deployed with CIS-2 badge | 11 passing | `13297` (badge); `13294` (pre-badge) |

The badge-gated `FanTicketing` and `FanStore` instances at `13296` and `13297`
use `membership = 13295/0`. The original instances at `13293` and `13294` still
reference the pre-badge membership contract at `13292/0`.

The architecture and gate model are in [DESIGN.md](DESIGN.md). The live
full-stack testnet deployment and end-to-end results are in
[TESTNET.md](TESTNET.md).

## Prerequisites

```bash
rustup target add wasm32v1-none
cargo install cargo-concordium --locked
```

## Build

From the repository root:

```bash
make -C contracts test
```

Or build and test each contract manually. FanRegistry first:

```bash
cd contracts/fan-registry
cargo concordium build --out concordium-out/module.wasm.v1
cargo test
```

FanMembership, FanTicketing, and FanStore depend on earlier modules being built, because their tests deploy the full stack:

```bash
cd contracts/fan-registry
cargo concordium build --out concordium-out/module.wasm.v1

cd ../fan-membership
cargo concordium build --out concordium-out/module.wasm.v1
cargo test

cd ../fan-ticketing
cargo concordium build --out concordium-out/module.wasm.v1
cargo test

cd ../fan-store
cargo concordium build --out concordium-out/module.wasm.v1
cargo test
```

## Deploy order

1. Deploy and initialize `FanRegistry`.
2. Deploy and initialize `FanMembership` with the Registry contract address.
3. Deploy `FanTicketing` with the Registry and Membership addresses.
4. Deploy `FanStore` with the Registry and Membership addresses.

## Role flow

```
Admin
  applyIssuer -> approveIssuer
Issuer
  approveCreator -> createProfile -> attestProfile
Creator/Club
  setTier -> subscribe / grantSubscription
Fan
  recordFanVerification -> subscribe -> hasAccess
```

The Registry records that a fan is verified. The Membership contract records what they are entitled to. A ticket sale or content gate should check both when it needs both.

## Contract names and entry points

### FanRegistry

Init: `init_FanRegistry`

| Entry point | Caller |
|---|---|
| `applyIssuer` | any account |
| `approveIssuer` | admin |
| `revokeIssuer` | admin |
| `addVerifier` / `removeVerifier` | admin |
| `approveCreator` / `revokeCreator` | active issuer |
| `createProfile` / `updateProfile` | approved creator / profile owner |
| `attestProfile` / `revokeProfile` | profile issuer or admin |
| `recordFanVerification` | verifier |
| `revokeFanVerification` | verifier or admin |
| `getIssuer` | anyone |
| `getProfile` / `getProfileByOwner` / `getProfileOwner` | anyone |
| `isVerifiedProfile` / `isVerifiedFan` / `isApprovedCreator` | anyone |
| `getAdmin` / `getProfileCount` | anyone |

### FanMembership

Init: `init_FanMembership`

| Entry point | Caller |
|---|---|
| `setTier` | verified profile owner |
| `subscribe` | fan, payable |
| `grantSubscription` | admin / billing relayer |
| `cancel` | fan |
| `withdrawFees` | admin |
| `hasAccess` | anyone |
| `getSubscription` / `getTier` / `getMembershipToken` | anyone |
| `getPlatformFeeBps` / `getRegistry` | anyone |
| `transfer` / `updateOperator` | CIS-2 membership badge |
| `balanceOf` / `operatorOf` / `tokenMetadata` / `supports` | CIS-2 membership badge |

### FanTicketing

Init: `init_FanTicketing`

| Entry point | Caller |
|---|---|
| `createEvent` | verified profile owner |
| `buyTickets` | fan, payable |
| `buyTicketsFor` | payer buying for another fan, payable |
| `resellTicket` | ticket owner |
| `cancelListing` | listing seller |
| `buyResale` | buyer, payable |
| `scanTicket` | profile owner or admin |
| `refundTicket` | ticket owner, after cancellation |
| `cancelEvent` | profile owner or admin, before start |
| `settleEvent` | profile owner or admin, after start |
| `withdrawFees` | admin |
| `getEvent` / `getTicket` / `getListing` | anyone |
| `getFanEventCount` / `getPlatformFees` | anyone |
| `getRegistry` / `getMembership` | anyone |
| `transfer` / `updateOperator` | CIS-2 |
| `balanceOf` / `operatorOf` / `tokenMetadata` / `supports` | CIS-2 |

### FanStore

Init: `init_FanStore`

| Entry point | Caller |
|---|---|
| `createDrop` | verified profile owner |
| `setTierDiscount` | verified profile owner |
| `buyPhysical` | fan, payable |
| `buyCollectible` | fan, payable |
| `cancelDrop` | profile owner or admin, before sale end |
| `settleDrop` | profile owner or admin, after sale end |
| `refundOrder` | order owner, after cancellation |
| `refundCollectible` | collectible owner, after cancellation |
| `withdrawFees` | admin |
| `getDrop` / `getOrder` / `getCollectible` | anyone |
| `getTierDiscount` / `getFanDropCount` / `getPlatformFees` | anyone |
| `getRegistry` / `getMembership` | anyone |
| `transfer` / `updateOperator` | CIS-2 collectibles |
| `balanceOf` / `operatorOf` / `tokenMetadata` / `supports` | CIS-2 collectibles |

## Notes

- `subscribe` accepts CCD and requires exact payment. For fiat, the billing service confirms payment off-chain and calls `grantSubscription` with an invoice reference.
- Platform fees accumulate in the contract and are withdrawn by the admin with `withdrawFees`.
- Removing a verifier invalidates all fan verifications signed by that verifier. Add the replacement verifier and re-verify affected fans before removing the old key.
- `hasAccess` checks only the local subscription. A caller that needs a currently verified profile must also call `FanRegistry.isVerifiedProfile`. This is deliberate: existing subscribers keep access until expiry even if the issuer is later revoked.
- The platform fee is capped at 10% (1000 bps) at initialization.
- `setTier` requires a non-empty `metadata_url`. The URL can be an `ipfs://` URI or an HTTPS IPFS gateway URL, with an optional SHA-256 `metadata_hash`.
- `subscribe` and `grantSubscription` mint one non-transferable CIS-2 membership NFT per `(fan, profile)`. Renewal reuses the token and refreshes its expiry and metadata.
- `hasAccess` remains the authoritative entitlement check. The NFT is a wallet-visible badge, not a transferable access key.
- `transfer` rejects non-zero amounts with `MembershipNotTransferable`.
- Example badge metadata and IPFS pinning steps are in [fan-membership/metadata](fan-membership/metadata/README.md).

### FanTicketing notes

- Primary sale money is held in escrow until the event starts. If the organiser cancels before the event, ticket holders can call `refundTicket` and get the primary price back.
- Resale money is also held in escrow. At settlement, the seller receives the resale price minus the platform fee. If the event is cancelled, the resale buyer is refunded.
- `resellTicket` enforces `resale_cap_bps` over the original price. A ticket that has been resold cannot be transferred or resold again; this keeps the escrow and refund accounting unambiguous.
- `transferable = false` makes the ticket non-transferable through CIS-2. `resale_allowed` is a separate switch, so a ticket can be non-transferable but still resellable through the controlled listing.
- `buyTicketsFor` is the agent/parent checkout path. The payer pays; the ticket owner is the fan. The fan's verification and subscription are checked, not the payer's.
- Resale buyers pass the same verification and subscription gates as primary buyers. The per-fan limit counts cumulative purchases, so resale cannot be used to bypass it.
- `scanTicket` opens two hours before the event starts and closes at the event end.

### FanStore notes

- Physical merch stays off-chain. `buyPhysical` records the order reference and amount paid; shipping, inventory, returns, and tax are handled by the club.
- Collectibles are CIS-2 NFTs. `buyCollectible` mints one token per unit and stores the price paid per token.
- Drop sale money is held in escrow until `settleDrop`, callable after the sale window closes. If the club cancels before the sale ends, buyers call `refundOrder` or `refundCollectible`.
- Tier discounts are set per drop and per membership tier with `setTierDiscount`. The fan's active subscription tier determines the discount. Exact tier matches are used; set a discount for each tier you want to support.
- `transferable` controls CIS-2 transfers for collectibles. A non-transferable collectible can still be refunded after cancellation.
- Platform fees are tracked separately and withdrawn with `withdrawFees`. Ticket and drop escrow cannot be drained by the admin.
- New ticket and drop sales stop if the profile is revoked. Existing orders and collectibles can still be refunded or transferred under the rules above.
