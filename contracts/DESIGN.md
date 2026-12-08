# Fan Network Contract Design

## 1. Contract topology

Four contracts, deployed in this order:

| Contract | Responsibility | Depends on |
|---|---|---|
| **FanRegistry** | Admin-approved issuers, issuer-approved creators/clubs, profiles, attestations, fan verification records | None |
| **FanMembership** | Membership tiers, subscription expiry, `hasAccess` view | FanRegistry |
| **FanTicketing** | Events, sale windows, ticket purchases, CIS-2 ticket minting, controlled resale | FanRegistry, FanMembership |
| **FanStore** | Merch and collectible drops, optional CIS-2 collectibles | FanRegistry, FanMembership |

The split is deliberate. The Registry is the trust root and changes rarely. Membership changes on every subscription. Ticketing changes on every sale. Store changes on every drop. Keeping them separate limits the blast radius of a bug and lets each contract be upgraded or replaced without rewriting the others.

## 2. Role hierarchy

```
Admin (platform)
  └── approves issuers
        └── Issuer (league, federation, agency, venue group)
              └── approves creators/clubs
                    └── Creator/Club (profile owner)
                          ├── creates membership tiers
                          ├── creates events and ticket sales
                          ├── creates merch drops
                          └── gates content and community spaces
                                └── Fan
                                      ├── verified via Concordium ID
                                      ├── subscribes to a profile
                                      └── holds a non-transferable membership NFT/credential
```

- **Admin** is the platform account. It approves and revokes issuers, manages verifiers, and can intervene in disputes.
- **Issuer** is an organization that has been reviewed off-chain and approved on-chain. It approves the clubs/creators that fans can subscribe to. It does not approve individual fans.
- **Creator/Club** is an account approved by an issuer. It creates one profile and manages its own tiers, events, merch, and content.
- **Fan** is an account with a Concordium ID verification record. It may hold subscriptions and credentials.

## 3. The gate model

“Everything gated against subscriptions” is close, but too coarse. There are three independent checks:

1. **Verification gate** — is this a real, eligible person? Checked against `FanRegistry.isVerifiedFan`.
2. **Entitlement gate** — does this fan hold an active subscription for this profile at or above a required tier? Checked against `FanMembership.hasAccess`.
3. **Credential/token gate** — does this fan hold a specific fan token, badge, or Web3 ID credential? Checked against the token contract or credential registry.

Each sellable item or protected action carries a `Gate`:

```rust
pub struct Gate {
    pub requires_verification: bool,
    pub min_tier: u16,          // 0 = no subscription required
    pub credential: Option<CredentialId>,
}
```

Examples:

| Surface | Verification | Subscription | Credential |
|---|---|---|---|
| Public ticket sale | Yes | No (`min_tier = 0`) | No |
| Verified fan presale | Yes | No | No, or a presale badge |
| Member presale | Yes | Yes (`min_tier >= 1`) | No |
| Exclusive interview | Yes | Yes (`min_tier >= 2`) | No |
| Private community room | Yes | Yes (`min_tier >= 1`) | No |
| Fan-token vote | Yes | Yes | Yes (token balance) |
| Match-day experience | Yes | Yes (`min_tier >= 3`) | Yes, or lottery entry |
| General merch | No | No | No |
| Member merch discount | Yes | Yes (`min_tier >= 1`) | No |

This is why the Registry and Membership are separate. A fan can be verified without being a subscriber. A subscriber can be verified but not hold the fan token. A ticket can be sold publicly but still require a verified buyer. The gates compose; they do not collapse into one boolean.

## 4. FanRegistry

### State

```rust
pub struct State<S = StateApi> {
    pub admin: AccountAddress,
    pub verifiers: StateSet<AccountAddress, S>,
    pub issuers: StateMap<AccountAddress, Issuer, S>,
    pub creator_approvals: StateMap<(AccountAddress, AccountAddress), CreatorApproval, S>,
    pub profiles: StateMap<ProfileId, Profile, S>,
    pub profile_by_owner: StateMap<AccountAddress, ProfileId, S>,
    pub fan_verifications: StateMap<AccountAddress, FanVerification, S>,
    pub next_profile_id: u64,
}
```

### Entry points

| Entry point | Caller | Purpose |
|---|---|---|
| `init` | deployer | Set admin and initial verifiers |
| `applyIssuer` | any account | Request issuer status |
| `approveIssuer` | admin | Activate an issuer |
| `revokeIssuer` | admin | Revoke an issuer; all profiles approved by it stop verifying |
| `addVerifier` / `removeVerifier` | admin | Manage the backend proof verifiers |
| `approveCreator` | active issuer | Approve a club/creator account |
| `revokeCreator` | active issuer | Revoke a creator approval |
| `createProfile` | approved creator | Create the profile owned by the caller |
| `updateProfile` | profile owner | Update name and metadata URL |
| `attestProfile` | profile issuer or admin | Activate the profile and set expiry |
| `revokeProfile` | profile issuer or admin | Revoke the profile |
| `recordFanVerification` | verifier | Record a successful Concordium ID proof |
| `revokeFanVerification` | verifier or admin | Revoke a fan verification |
| `getIssuer` | anyone | Read an issuer |
| `getProfile` | anyone | Read a profile |
| `getProfileByOwner` | anyone | Map an owner to a profile |
| `isVerifiedProfile` | anyone | Check profile status, issuer status, creator approval, and expiry |
| `isVerifiedFan` | anyone | Check fan verification and expiry |
| `isApprovedCreator` | anyone | Check an issuer → creator approval |
| `getAdmin` | anyone | Read the admin |
| `getProfileCount` | anyone | Read the profile counter |

### Revocation cascade

Revoking an issuer does not iterate over every profile. Instead, `isVerifiedProfile` checks:

1. The profile status is `Active`.
2. The profile attestation has not expired.
3. The profile's issuer is still `Active`.
4. The issuer → creator approval is not revoked.

This makes issuer revocation O(1) and prevents a revoked issuer from keeping stale profiles alive. The same pattern should be used in Membership and Ticketing: never cache a boolean that can go stale; re-check the source of truth.

### Verifier centralization

`recordFanVerification` is the one place where a backend key can create verified fans. For a hackathon this is acceptable. For production:

- Run multiple verifier keys and require a threshold, or
- Anchor a Web3 ID credential that can be checked independently, or
- Make the verifier's attestation expire quickly and require periodic re-proof.

At minimum, log the verifier, the proof type, and the expiry, and make verifier keys rotatable. In the first implementation, removing a verifier invalidates every fan verification signed by that verifier. Rotate by adding the new verifier, re-verifying affected fans, then removing the old key.

The off-chain half of this flow is implemented in the TypeScript backend [backend/README.md](../backend/README.md): it issues a single-use challenge, calls the Concordium verifier, checks account binding and issuer allowlists, and records through a signer adapter.

## 5. FanMembership

### State

```rust
pub struct State<S = StateApi> {
    pub registry: ContractAddress,
    pub admin: AccountAddress,
    pub platform_fee_bps: u16,
    pub next_token_id: u32,
    pub tiers: StateMap<(ProfileId, u16), Tier, S>,
    pub subscriptions: StateMap<(AccountAddress, ProfileId), Subscription, S>,
    pub tokens: StateMap<MembershipTokenId, MembershipToken, S>,
    pub address_state: StateMap<Address, AddressState<S>, S>,
    pub all_tokens: StateSet<MembershipTokenId, S>,
}
```

A `Tier` carries the price, duration, benefits hash, and an off-chain metadata URL with an optional SHA-256 hash. A `Subscription` carries the tier, start and expiry, auto-renew flag, and the membership token id.

### Entry points

| Entry point | Caller | Purpose |
|---|---|---|
| `init` | deployer | Set registry address and platform fee |
| `setTier` | profile owner | Create or replace a tier, only if the profile is verified |
| `subscribe` | fan | Pay for a tier; record expiry and mint or refresh the membership NFT |
| `grantSubscription` | admin | Grant a subscription after an off-chain fiat payment |
| `cancel` | fan | Stop auto-renew; the paid period remains active |
| `withdrawFees` | admin | Withdraw accumulated platform fees |
| `hasAccess` | anyone | View: active subscription at or above `min_tier` |
| `getSubscription` | anyone | View: tier, expiry, status, and token id |
| `getTier` | anyone | View: price, duration, benefits hash, metadata URL |
| `getMembershipToken` | anyone | View: the membership NFT record |
| `transfer` / `updateOperator` / `balanceOf` / `operatorOf` / `tokenMetadata` / `supports` | CIS-2 | Standard membership badge interface |

### Membership NFT and IPFS metadata

Membership is still an entitlement ledger first: `hasAccess` is the source of truth for gates. The NFT is a non-transferable CIS-2 badge that makes the subscription visible in wallets and marketplaces.

- `subscribe` and `grantSubscription` mint one membership NFT per `(fan, profile)`.
- Renewal or a tier change reuses the same token and updates its expiry, tier, and metadata.
- `transfer` rejects every non-zero transfer with `MembershipNotTransferable`. `updateOperator` is implemented for CIS-2 compatibility but cannot move the badge.
- Each tier stores a `metadata_url` and optional `metadata_hash`. The URL can be an `ipfs://` URI or an HTTPS IPFS gateway URL.
- The contract stores only the URL and hash on-chain. The image and JSON live on IPFS or another off-chain store.
- If a tier's metadata changes, existing badges keep the old URL until the fan renews. That keeps the issued badge immutable.

### Payment

Do not require fans to hold CCD. The contract should accept a payment token (CCD or a stablecoin PLT) and emit an entitlement event. For fiat, the platform's payment processor confirms the payment off-chain and a relayer calls `grantSubscription` with an auditable reference. The on-chain contract is the entitlement ledger, not the checkout.

The first implementation accepts exact CCD payment, splits the platform fee, pays the profile owner immediately, and lets the admin withdraw accumulated fees.

### Why a separate contract

Membership is read on every ticket purchase and every content gate. Keeping it separate from Ticketing lets you upgrade the sales logic without migrating subscriptions. It also makes the `hasAccess` view a stable, minimal interface that other contracts can depend on.

## 6. FanTicketing

### State

```rust
pub struct State<S = StateApi> {
    pub registry: ContractAddress,
    pub membership: ContractAddress,
    pub admin: AccountAddress,
    pub platform_fee_bps: u16,
    pub platform_fees: Amount,
    pub next_event_id: EventId,
    pub next_ticket_id: u32,
    pub events: StateMap<EventId, Event, S>,
    pub tickets: StateMap<TicketId, Ticket, S>,
    pub listings: StateMap<TicketId, Listing, S>,
    pub resale_escrows: StateMap<TicketId, ResaleEscrow, S>,
    pub event_resales: StateMap<EventId, StateSet<TicketId, S>, S>,
    pub fan_event_count: StateMap<(AccountAddress, EventId), u32, S>,
    pub address_state: StateMap<Address, AddressState<S>, S>,
    pub all_tokens: StateSet<TicketId, S>,
}
```

Tickets are CIS-2 non-fungible tokens (`TokenIdU32`, amount `TokenAmountU8`). The contract emits standard CIS-2 `Mint`, `Transfer`, `TokenMetadata`, and `UpdateOperator` events, plus a separate `TicketingEvent` stream for event lifecycle, refunds, scans, and resales.

### Entry points

| Entry point | Caller | Purpose |
|---|---|---|
| `init` | deployer | Set registry, membership, admin, and fee |
| `createEvent` | verified profile owner | Create an event with a gate and sale windows |
| `buyTickets` | any account, payable | Check gates, enforce limits, mint CIS-2 tickets |
| `buyTicketsFor` | payer, payable | Buy for another fan; the fan's gates are checked |
| `resellTicket` | ticket owner | List a ticket at or below the cap |
| `cancelListing` | listing seller | Remove a listing |
| `buyResale` | buyer, payable | Buy a listed ticket; money is held in escrow |
| `cancelEvent` | profile owner or admin | Cancel before start; enable refunds |
| `refundTicket` | ticket owner | Refund a primary or resale ticket after cancellation |
| `scanTicket` | profile owner or admin | Mark a ticket used at the gate |
| `settleEvent` | profile owner or admin | Release primary and resale escrow after start |
| `withdrawFees` | admin | Withdraw only accumulated platform fees |
| `getEvent` / `getTicket` / `getListing` | anyone | Read event, ticket, and listing state |
| `getFanEventCount` / `getPlatformFees` | anyone | Read purchase counts and fees |
| `transfer` / `updateOperator` / `balanceOf` / `operatorOf` / `tokenMetadata` / `supports` | CIS-2 | Standard token interface |

### Money flow

Primary sale money is held in the contract until `settleEvent`, which is callable after the event starts. At settlement:

- primary payout = `(sold - refunded_primary) * price`
- platform fee = `platform_fee_bps` of the payout
- the profile owner receives the rest

Resale money is held separately. At settlement, the resale seller receives the resale price minus the platform fee. If the event is cancelled before it starts, primary holders and resale buyers can call `refundTicket`; the contract still holds their money because nothing has been settled yet.

### Ticket transferability

The event has two independent switches:

- `transferable` controls the standard CIS-2 `transfer` path.
- `resale_allowed` controls the controlled `resellTicket` / `buyResale` path.

A non-transferable ticket can still be resold through the controlled listing if `resale_allowed` is true. A ticket that has been resold is frozen: it cannot be transferred or resold again. That keeps the resale escrow and refund accounting unambiguous.

Resale buyers pass the same verification and subscription gates as primary buyers. The per-fan limit counts cumulative purchases, so a fan cannot use resale to bypass the event limit.

### Agent purchases

`buyTicketsFor` is the first agent path. The payer pays; the ticket owner is the fan. The contract checks the fan's verification and subscription, not the payer's. This covers parents, group organisers, and club staff buying on behalf of a fan.

A delegated spending authorization (agent, max quantity, max price, seller allowlist, validity window) is a later layer. It should be enforced in this contract, because this is the contract that moves the money.

## 7. FanStore

### State

```rust
pub struct State<S = StateApi> {
    pub registry: ContractAddress,
    pub membership: ContractAddress,
    pub admin: AccountAddress,
    pub platform_fee_bps: u16,
    pub platform_fees: Amount,
    pub next_drop_id: DropId,
    pub next_order_id: OrderId,
    pub next_collectible_id: u32,
    pub drops: StateMap<DropId, Drop, S>,
    pub orders: StateMap<OrderId, Order, S>,
    pub collectibles: StateMap<CollectibleId, Collectible, S>,
    pub tier_discounts: StateMap<(DropId, u16), u16, S>,
    pub fan_drop_count: StateMap<(AccountAddress, DropId), u32, S>,
    pub address_state: StateMap<Address, AddressState<S>, S>,
    pub all_tokens: StateSet<CollectibleId, S>,
}
```

A drop is either `Physical` or `Collectible`. Physical drops create order records. Collectible drops mint CIS-2 NFTs (`TokenIdU32`, amount `TokenAmountU8`). The contract emits standard CIS-2 events for collectibles and a `StoreEvent` stream for drops, discounts, orders, refunds, and settlement.

### Entry points

| Entry point | Caller | Purpose |
|---|---|---|
| `createDrop` | verified profile owner | Create a physical or collectible drop |
| `setTierDiscount` | verified profile owner | Set a discount for a membership tier |
| `buyPhysical` | fan, payable | Record an order reference; fulfilment is off-chain |
| `buyCollectible` | fan, payable | Mint one CIS-2 token per unit |
| `cancelDrop` | profile owner or admin | Cancel before the sale ends; enable refunds |
| `settleDrop` | profile owner or admin | Release escrow after the sale ends |
| `refundOrder` | order owner | Refund a physical order after cancellation |
| `refundCollectible` | collectible owner | Refund and burn a collectible after cancellation |
| `withdrawFees` | admin | Withdraw only accumulated platform fees |
| `getDrop` / `getOrder` / `getCollectible` | anyone | Read drop, order, and collectible state |
| `getTierDiscount` / `getFanDropCount` / `getPlatformFees` | anyone | Read discounts, counts, and fees |
| `transfer` / `updateOperator` / `balanceOf` / `operatorOf` / `tokenMetadata` / `supports` | CIS-2 | Standard collectible interface |

### Physical vs collectible

Physical merch should not be fully on-chain. `buyPhysical` records the order reference, quantity, and amount paid. Shipping, inventory, returns, and tax stay in the club's fulfilment system. The reference should be an order ID or a hash, not a shipping address.

Collectibles are fully on-chain. `buyCollectible` mints one NFT per unit and stores the price paid per token. `transferable` controls whether the collectible can move through the standard CIS-2 `transfer` path.

### Money flow

All drop sale money is held in escrow until `settleDrop`, which is callable after `sale_end`:

- payout = remaining drop escrow
- platform fee = `platform_fee_bps` of the payout
- the profile owner receives the rest

The escrow tracks actual amounts paid, so tier discounts and partial refunds are handled correctly. If the club cancels before `sale_end`, buyers call `refundOrder` or `refundCollectible`; refunds reduce the drop escrow. `withdrawFees` can only withdraw accumulated platform fees, never escrow.

### Tier discounts

`setTierDiscount` stores a basis-point discount for `(drop, tier)`. At purchase, the contract reads the fan's active subscription from `FanMembership.getSubscription`. If the subscription is active, its tier is used to look up the discount. Exact tier matches are used; set a discount for each tier you want to support. The same subscription read enforces `min_tier`.

### Refunds

Refunds are only available after the club cancels the drop and before settlement:

- Physical: `refundOrder` pays the order owner the exact amount paid and marks the order refunded.
- Collectible: `refundCollectible` pays the current token owner the exact price paid for that token, burns the token, and marks it refunded.

A refunded collectible cannot be transferred. A resold or transferred collectible refunds the current owner, which is the address that holds the asset at cancellation time.

## 8. Build order

1. **FanRegistry** — trust root; no dependencies.
2. **FanMembership** — depends on Registry views.
3. **FanTicketing** — depends on Registry and Membership.
4. **FanStore** — depends on Registry and Membership.

The Registry is implemented first because every other contract depends on its views. It is also the contract where a bug is most expensive: a fake issuer or a fake fan verification undermines everything downstream.

## 9. Security checklist

- [ ] Every mutable entry point has an explicit caller check.
- [ ] Every view that returns “verified” re-checks issuer status, creator approval, and expiry.
- [ ] No unbounded loops over `StateMap` entries.
- [ ] All timestamps use `ctx.metadata().slot_time()`; no client-supplied “now.”
- [ ] Expiry comparisons use `>` not `>=` consistently.
- [ ] Parameter parsing uses `?` with a `ParseError` conversion.
- [ ] Events are emitted for every state change that an off-chain indexer needs.
- [ ] Cross-contract calls check the returned value and handle invocation failure.
- [ ] Payment splits use basis points with an explicit cap and event.
- [ ] Refunds and cancellations have a deadline and a replay guard.
- [ ] Agent authorizations are scoped, revocable, and auditable.
- [ ] The contract is tested against unauthorized callers, expired credentials, revoked issuers, and double spends.

## 10. Open decisions

1. **One profile per owner, or many?** The first build uses one profile per owner. Many profiles per owner is possible but complicates `profile_by_owner`.
2. **One issuer per creator, or many?** The state supports many `(issuer, creator)` approvals. A creator chooses an issuer when creating a profile.
3. **What happens when an issuer is revoked?** Profiles stop verifying immediately; existing subscriptions and tickets remain valid until expiry. New sales should be blocked by the Membership/Ticketing contracts checking `isVerifiedProfile`.
4. **Are tickets transferable?** The Ticketing contract exposes independent `transferable` and `resale_allowed` switches. A deployment can issue non-transferable tickets with controlled resale, or transferable tickets, without changing code.
5. **Is the fan token transferable?** Defer until legal review. Start with a non-transferable membership credential and off-chain points.
