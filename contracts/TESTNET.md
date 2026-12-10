# Fan network testnet deployment

This is a live deployment of the full fan-network contract stack on Concordium
Testnet. A consolidated explorer-link ledger is in
[`submission/TX_LINKS.md`](../submission/TX_LINKS.md). It follows the
[quick-start](https://docs.concordium.com/en/mainnet/tutorials/quick-start.html)
flow: create an identity and account, fund it from the faucet, deploy the
modules, initialize the contracts, and exercise the role and purchase flows.

## Deployed contracts

All contracts use `admin = None`, so the initializing account is the admin.
The original `FanMembership`, `FanTicketing`, and `FanStore` use a platform fee
of 500 bps (5%). The badge-enabled `FanMembership`, `FanTicketing`, and
`FanStore` use 250 bps (2.5%).

| Contract | Module reference | Address | Client name |
|---|---|---|---|
| `FanRegistry` | `f4cf05c36f6d477f8fb9dbf5f7fe9754a760dfb98ef463fe3052e0b20d127be5` | `{"index":13291,"subindex":0}` | `fan-registry-testnet` |
| `FanMembership` | `7bcc2acd8fa2795c8165e3c49995b8e5d129161e5ecbdcb015341a041a9dd22b` | `{"index":13292,"subindex":0}` | `fan-membership-testnet` |
| `FanMembership` (CIS-2 badge) | `6ab38b5da998b69900ea45a38e3d0be1e4f295b7ef256815c481475656d1cf66` | `{"index":13295,"subindex":0}` | `fan-membership-badge` |
| `FanTicketing` | `4dd5f1187e4761ea32ca1128c0ed04d698bed52626dc3e4447b642ba145388d3` | `{"index":13293,"subindex":0}` | `fan-ticketing-testnet` |
| `FanStore` | `94b9febb84abd60f83c51fe1006859ce2c6773c7c3ec536c99fbeb7961850f15` | `{"index":13294,"subindex":0}` | `fan-store-testnet` |
| `FanTicketing` (CIS-2 badge) | `4dd5f1187e4761ea32ca1128c0ed04d698bed52626dc3e4447b642ba145388d3` | `{"index":13296,"subindex":0}` | `fan-ticketing-badge` |
| `FanStore` (CIS-2 badge) | `94b9febb84abd60f83c51fe1006859ce2c6773c7c3ec536c99fbeb7961850f15` | `{"index":13297,"subindex":0}` | `fan-store-badge` |

Both `FanMembership` instances were initialized with `registry = 13291/0`.
The original `FanTicketing` and `FanStore` were initialized with
`membership = 13292/0`. The badge-gated instances at `13296/0` and `13297/0`
were initialized with `membership = 13295/0`.

The original `FanMembership` at `13292/0` predates the CIS-2 membership badge.
A new badge-enabled deployment is live at `13295/0` (see below). The original
downstream contracts at `13293/0` and `13294/0` remain as historical
deployments. Use `13296/0` and `13297/0` for badge-gated ticket and merch
flows.

## CIS-2 membership badge deployment

Deployed on `2026-12-08` with the deployment account above.

| Item | Value |
|---|---|
| Module reference | `6ab38b5da998b69900ea45a38e3d0be1e4f295b7ef256815c481475656d1cf66` |
| Contract address | `{"index":13295,"subindex":0}` |
| Client name | `fan-membership-badge` |
| Registry | `{"index":13291,"subindex":0}` |
| Platform fee | `250` bps (2.5%) |

| Step | Transaction |
|---|---|
| Deploy module | `c4dbe3e510ca476a0bfa130829e7f600f67b4682b85bb9516f9f3ce17b63f074` |
| Initialize | `fa470e80014f4d7d42638180c26e9731abfa1b2667aafa5b0576dd527e77bdd5` |
| `setTier` tier 1 | `b8032f552e1b51c349b341a772b32b75e99b2f5c23c316ffa4deaf9bca984763` |
| `subscribe` | `2654db198a6d76156dc2f5205d81267d1e5839b3f64e1e5ed8a2408bab200a2a` |
| Renewal `subscribe` | `be494e471db4dc9c5b294f6430a0c65a535d8c005d7a896608cd838b4d3b810b` |
| `grantSubscription` | `376ac95598c04a23e842d761c14490b37d8b2424c9153738752619849ec7f5e6` |
| `withdrawFees` | `073556d0c5195f7a59404a78f74f38b4a5c5a605781948c7af3d2b32d8023c8f` |

Tier `1` was configured at `1 CCD` (`price = 1000000` microCCD) for 30 days,
with `metadata_url = ipfs://bafyexamplecid/gold-membership.json` and the
SHA-256 hash of the example metadata JSON.

End-to-end results:

- `getRegistry` returned `13291/0`; `getPlatformFeeBps` returned `250`.
- `subscribe` minted membership token `00000000` to the deployment account.
- `getMembershipToken(00000000)` showed profile `1`, tier `1`, the metadata URL
  and hash, and `issued_at = 2026-12-08T00:48:55.033Z`.
- `balanceOf` returned `1`; `hasAccess` returned `true`.
- `tokenMetadata` returned the IPFS URL and the expected SHA-256 hash.
- A simulated non-zero `transfer` was rejected with
  `MembershipNotTransferable`; a zero `transfer` succeeded.
- Renewal reused token `00000000` and moved expiry from
  `2027-01-07T00:48:55.033Z` to `2027-02-06T00:48:55.033Z`.
- `grantSubscription` reused the same token and moved expiry to
  `2027-02-07T00:48:55.033Z`.
- `withdrawFees` moved `0.05 CCD` of platform fees to the admin and left the
  contract balance at `0 CCD`.
- `supports` returned `Support` for `CIS-0` and `CIS-2`, and `NoSupport` for
  `CIS-3`.

The deployment account is
`4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A`. Its seed is not stored in
this repository.

## Badge-gated ticketing and store deployment

Deployed on `2026-12-08` from the existing `FanTicketing` and `FanStore`
modules. The module hashes are unchanged; only the initial state is new.

| Item | FanTicketing | FanStore |
|---|---|---|
| Module reference | `4dd5f1187e4761ea32ca1128c0ed04d698bed52626dc3e4447b642ba145388d3` | `94b9febb84abd60f83c51fe1006859ce2c6773c7c3ec536c99fbeb7961850f15` |
| Contract address | `{"index":13296,"subindex":0}` | `{"index":13297,"subindex":0}` |
| Client name | `fan-ticketing-badge` | `fan-store-badge` |
| Registry | `13291/0` | `13291/0` |
| Membership | `13295/0` | `13295/0` |
| Platform fee | `250` bps | `250` bps |
| Initialize transaction | `edf78f22698a55562158d7fafd8282c4f8a2fafa8df7f62bbd271584f581fd64` | `fd432de39f7bf4c8ae7107bb0d922a19767e24f6e4e3d4f8ddd15bcf3368647a` |

| Step | Transaction |
|---|---|
| `createEvent` event 0 | `1ba8f571011d6feb34d6d69eba1a8dbe525c654627e41dd1580263124f73e8eb` |
| `buyTickets` ticket 0 | `19809886dc1f89c4788c032e6e46feb100cc4a8f69510ac01bb6746a082a9174` |
| `createEvent` tier-2 event 1 | `6811e8091d84d552ef034513fdb63c1f41528a0491293c33aeb076f360a01c2d` |
| `createEvent` scan event 2 | `05bc4fb26a21f2951eafe31c413ee934274f6ff72d2b4377f9b535db78b00385` |
| `buyTickets` ticket 1 | `189bc8f154786737107d9a93daba85220926dc5f22f4d13cf128898dec88b1fb` |
| `scanTicket` ticket 1 | `0354c7edcd53f5168ec69003104722db2f0e1127654604d663dfaa536c59e800` |
| `createDrop` physical 0 | `b3a2045d9f76ba9d0f3b547ca6558001f6e38988c475a1d59423307155904d12` |
| `createDrop` tier-2 drop 1 | `806aafb79efcb7c6da3df973a11226e64e15adaea9eca9d3a1aad44a592b67de` |
| `setTierDiscount` drop 0 | `add59d345758c0abd9fe482c297fd531ba492b5e08f5b5bfc589523eb1dae2e1` |
| `buyPhysical` order 0 | `bb07352767cf88413974bb931812111790efc083850fa9d77a61df0e3445fb21` |

End-to-end results:

- `getMembership` returned `13295/0` on both new contracts.
- `hasAccess` returned `true` for the subscribed deployment account and `false`
  for verified account `4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU`,
  which has no subscription.
- Event `0` required tier `1`; `buyTickets` minted ticket `00000000` to the
  deployment account. `getEvent` showed `sold = 1`.
- Event `2` also required tier `1`; `buyTickets` minted ticket `01000000`.
  `scanTicket` succeeded and `getTicket` showed `status = Scanned` with
  `scanned_at = 2026-12-08T01:08:23.033Z`.
- Event `1` required tier `2`. A simulated `buyTickets` from the tier-1
  subscriber was rejected with `SubscriptionRequired`.
- Drop `0` was a `3 CCD` physical item with a `1000` bps tier-1 discount.
  `buyPhysical` charged `2.7 CCD`; `getOrder(0)` returned `paid = 2700000`,
  `status = Paid`, and `getDrop(0)` showed `escrow = 2700000`.
- Drop `1` required tier `2`. A simulated `buyPhysical` from the tier-1
  subscriber was rejected with `SubscriptionRequired`.
- `getTierDiscount(0, 1)` returned `1000` bps.

Ticket and membership token IDs use `TokenIdU32` hex in JSON. The byte order is
little-endian: token `1` is `01000000`, not `00000001`. The first scan attempt
used `00000001` and correctly returned `TicketNotFound`.

## Transactions

### FanRegistry

| Step | Transaction |
|---|---|
| Deploy module | `5f62468b7ca27ee70b0e8340f0def49e1338e023d2d417afad580cf026ce2744` |
| Initialize | `28491e20b7c85803c921ea55e42081fa758d02cfea130d987a959341611714e8` |
| `recordFanVerification` | `ec26dc40f47b5074df810f915425407bb99122c74af46bf654ae1a59d0034e23` |
| `applyIssuer` | `7b50141a0e60e42c7c5dca5a98a2690c30b0247574febd5438dcfc39c432fc8c` |
| `approveIssuer` | `4d26c38878083746af6a491532ae4761942d48d55250383a87776626e83c071f` |
| `approveCreator` | `a3d9a9ef5d82270e7db8f66b26e383253593935fb93f4090efd3d2ab2f7ddab1` |
| `createProfile` | `c6df020369a364c270dba10de51b9353fe6d6cb71f3a82c433020b36bbf77cc8` |
| `attestProfile` | `df9204a92f27d0b1add88c361c8f2d6d39fb0fe3ce0ba5fbc800cb78c4ecad1f` |

### FanMembership

| Step | Transaction |
|---|---|
| Deploy module | `c650d047fe990c8e62b3ee745a01ef4d269d27691a45b32b433a5986e72fd5b2` |
| Initialize | `170d0abb1198762aa2f38e0bd0864b66c5a5453071b14c666bae04ba6aa389cb` |
| `setTier` | `687a9de36c62ccdcc8ec88cccce060f7b0903e1ca2ead042a13d993475a7b5a9` |
| `subscribe` | `48e4157629b59e38d5de8eeac2d789aa063dd187970c3af6d676c557323d1551` |
| `grantSubscription` | `8dcfba198944d12828cbbc7f3575655b30d0458b58b3bbcb4dbb284e5db9a6e0` |
| `withdrawFees` | `89051dc726810c579d0f37768eb66848c4f0a79965f855caca693e59ad65181f` |

### FanTicketing

| Step | Transaction |
|---|---|
| Deploy module | `4ec4b8269441ee2c023df1962f0a60af8d9732e6b99c2b4e8e4f7673c5e8a4fb` |
| Initialize | `1969c0f1c4b2a64db04b73f5cce159bcda8f6a0358af6e78249796b6ce55fd4c` |
| `createEvent` event 0 | `5534a93acc44bfca85cde47e8a806b70593464a01fe25b48113cec54dbec35f2` |
| `buyTickets` ticket 0 | `a5605abfeb5cc3f32cc4817db4fe6a8f78d6775e27ed6bc3488351432c1ecd36` |
| `scanTicket` ticket 0 | `25bba0fb2e6e0aa3cd0026bbe19bec3270f91294636675861ea54284be4f0ee6` |
| `createEvent` event 1 | `0150b25b6988cddd88b2d03a37abddf935925cf1950d9ea200d47f09dedfa169` |
| `buyTickets` ticket 1 | `e7950a52d6a16ddb1c532cc5dd47d6cbf1ca8d2acd29f1323e6b5ed21b25c2c0` |
| `settleEvent` event 1 | `94400760f84406157aec2d3f24211a0589d2514c32e10fe11a05f0f4a48a02b6` |
| `withdrawFees` | `13a25d57c736ad3d1b326ae07217e13d4765db2a9cfd9b9807b4de6ec58ad707` |

### FanStore

| Step | Transaction |
|---|---|
| Deploy module | `cf5cdab9f036c2d92325098e19d044df151d549d95186f5a4efaa274afc40214` |
| Initialize | `93be17d4fd7448d9078cddcb8ca635d4f752aa824dfc6f5d069244272a2dd096` |
| `createDrop` physical 0 | `6672ca41a446a46f77a30e360e3e4df1c5cf32cf34032c38ef146579b2640ec8` |
| `createDrop` collectible 1 | `e00832afea9833c9e313556fbd93624c29eb025a0cc99575b2882b21432e68ea` |
| `setTierDiscount` drop 0 | `4adf0f35dffd4f66a57d4045851292eb77e5adfc3fea4588c5a8c64b8da92e7b` |
| `setTierDiscount` drop 1 | `d1f8308ada95131a364388b92128bf18632beeee1e588f9e733217f24af4c5fa` |
| `buyPhysical` order 0 | `ab1fee144d28098a0a36d72d5d7a56dd7390c218e84f4209deb1e183102ae21e` |
| `buyCollectible` token 0 | `9e47163e600b6ba1282f3e0b6ab3a93aa09586fac50e87b4e04c4cff31286058` |
| `createDrop` settlement 2 | `c5c7e2deb191412ee4ebeecae5672236b0b4f35c63246b94e62ce9debd234c3d` |
| `setTierDiscount` drop 2 | `bca5aab06b7d8300784e24486e870c365f33e772d5a297c4230025a45f9cd2d7` |
| `buyPhysical` order 1 | `4cae765e3cc956f85aa0cf841727c6cfbb16343a5e8c591983f8b0008f869152` |
| `settleDrop` drop 2 | `5f52ebc1d4fd65d9a5df7d5d9f0a1496a33c48f6d6b7f9198fa72dd14bc3b3fc` |
| `withdrawFees` | `71fc0badd427ec968756a8209378fd622a9530eae2ed7f8dd8ed5d8e59904ad3` |

## End-to-end results

### Registry

The full trust chain was exercised with one account acting as admin, verifier,
issuer, and creator:

1. `getAdmin` returned the deployment account.
2. `isVerifiedFan` returned `false` before `recordFanVerification`, then `true`.
3. `applyIssuer` created a pending issuer; `approveIssuer` made it `Active`.
4. `isApprovedCreator` returned `false` before `approveCreator`, then `true`.
5. `createProfile` created profile `1` as a `Club` in `Pending` status.
6. `attestProfile` moved profile `1` to `Active`.
7. `isVerifiedProfile(1)` returned `true`; `getProfileCount` returned `1`.
8. `getIssuer` and `getProfile` returned the expected active records.
9. `getProfileByOwner` returned `1`; `getProfileOwner(1)` returned the
   deployment account.

### Membership

Tier `1` was configured at `1 CCD` for 30 days. `hasAccess` returned `false`
before the subscription and `true` after `subscribe`. Immediately after
`subscribe`, the stored subscription started at `2026-12-07T23:03:43Z` and
expired at `2027-01-06T23:03:43Z`.

The contract retained the 5% platform fee (`0.05 CCD`) from the 1 CCD payment.
`withdrawFees` transferred it to the admin and left the contract balance at
`0 CCD`.

The fiat/admin path was also tested: `grantSubscription` extended the same fan
by one day with reference `INV-TEST-001`. `getSubscription` then showed an
expiry of `2027-01-07T23:03:43Z`.

### Ticketing

Event `0` was created at `2 CCD` per ticket with `min_tier = 1` and
`requires_verification = true`. Buying one ticket succeeded because the fan was
verified and held an active tier-1 subscription.

- `getEvent(0)` showed `sold = 1`.
- `getTicket(0)` showed a valid ticket owned by the deployment account.
- `scanTicket(0)` changed the ticket status to `Scanned` and recorded the scan
  time.
- Event `0` remains active and holds `2 CCD` in primary-sale escrow until its
  start time.

Event `1` used a short sale window so settlement could be tested immediately.
It sold one ticket, then `settleEvent(1)` succeeded after the event start. The
contract calculated a `0.1 CCD` platform fee on the `2 CCD` sale. `withdrawFees`
transferred the fee and left `0 CCD` of platform fees.

### Store

Two drops were created with a 10% tier-1 discount:

- Drop `0`: physical tee, list price `3 CCD`, discounted price `2.7 CCD`.
- Drop `1`: collectible poster, list price `5 CCD`, discounted price `4.5 CCD`.

`buyPhysical` created order `0` with reference `ORDER-TEST-001` and paid
`2.7 CCD`. `buyCollectible` minted collectible token `0` to the fan and recorded
a paid price of `4.5 CCD`. Both drops showed the expected `sold` and `escrow`
values.

Drop `2` used a short sale window to test settlement. It sold one physical item
at the discounted price of `0.9 CCD`. An early `settleDrop` call was rejected
with `DropNotEnded` (transaction
`ec4fe34bf2dd56504df0f0422de176f6e161cddb14f9e9c23dc0c365826b50dd`), confirming
the time guard. The retry after the sale window succeeded, produced a
`0.045 CCD` platform fee, and left the drop escrow at `0 CCD`.

### Signer acceptance

The new signer service was exercised against the live Registry. It generated a
fresh account, `4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU`, submitted
`recordFanVerification`, and `isVerifiedFan` returned `true`.

Transaction:
`0a6ece55ee07c93a891cc39a431418026cba6944a9689aca67e440bca676ed2e`.

### Identity backend acceptance

The TypeScript verifier backend was run with the HTTP recorder pointed at the
signer service, and the signer recorded a live verification for the deployment
account:

| Item | Value |
|---|---|
| Verification request | `c676fd746bcac6a2e34b499a4ca541cf` |
| Challenge | `e55ab78d4b72da66717226a370f6fa960b0049636c4ddf69065a19c8a9e18279` |
| Evidence hash | `fefa23a5930223e66582acb2a7e96ac6318d6eb6b951fb07a286721019b3f31e` |
| Signer transaction | `0d6e9fedf8bf6590349d3918d32960f3f597fb097137c1ae0b08ef439a7e1363` |
| Registry result | `FanVerified`; `isVerifiedFan` = `true` |
| Verification expiry | `2027-01-07T01:14:36Z` |

The verified account then subscribed to membership `13295/0` for tier `1`:

| Item | Value |
|---|---|
| Subscription transaction | `dbb1e3e89ef0fa7ad96b0b427718099f2ce1e56dc5fcf0d80aab4412b5a3531c` |
| Subscription expiry | `2027-03-09T00:48:55.033Z` |
| Badge token | `00000000` (already minted; the renewal reused it) |
| `balanceOf` | `1` |
| `hasAccess` | `true` |

A replay of the same verification request returned
`409 request_already_used`.

This run used a local verifier stub that echoed the requested challenge and
statement and returned an approved IDP credential bound to the requesting
account. The backend, signer, registry, membership, and badge paths are live;
the zero-knowledge proof itself still needs a real wallet presentation against
the hosted or self-hosted verifier.

### Club-manager attestation acceptance

The backend was then exercised for the `club_manager` purpose. Profile `1` was
revoked first so it returned to a non-active state, then attested again through
the manager proof flow. The stub returned both an IDP credential and a Web3 ID
credential from the configured issuer allowlist.

| Item | Value |
|---|---|
| Revoke transaction | `92c8d779b790aec5bd944493c5e41fdbe2524d2af9ac5c2e139cdee20c9157b1` |
| Verification request | `c8ba7ea23581480b0bbbf2896235d0b0` |
| Challenge | `15a94e98e8a730f4a074405594b328a2e9eeb07014e214fae9f10507e7eae372` |
| Evidence hash | `d6728ec72d30ca970ead0a556c7e79c2151fc1ef006edc4b99d6c40df27d6956` |
| Signer transaction | `3a226940d3a15638db0f720121097ffd0a4537cef09725f8f44ecd1935e495dc` |
| On-chain call | `attestProfile(profile_id = 1, expires_at = 2027-01-07T01:27:06Z)` |
| Registry result | `ProfileAttested`; `isVerifiedProfile(1)` = `true` |

The profile returned to `Active` with expiry `2027-01-07T01:27:06Z`, and a replay
of the same manager request returned `409 request_already_used`. A request that
named a different account for the same profile was rejected by the signer before
submission with `account ... does not own profile 1`. This run also used the
local verifier stub, so the zero-knowledge proof still needs a real wallet
presentation.

## Contract balances after the tests

As of `2026-12-08T01:27Z`:

| Contract | Balance | Meaning |
|---|---|---|
| `FanMembership` (`13292`) | `0 CCD` | Fee withdrawn |
| `FanMembership` (`13295`, CIS-2 badge) | `0.025 CCD` | Subscription fee from the identity acceptance run |
| `FanTicketing` (`13293`) | `2 CCD` | Event 0 primary-sale escrow |
| `FanStore` (`13294`) | `7.2 CCD` | Drops 0 and 1 escrow |
| `FanTicketing` (`13296`, CIS-2 badge) | `3 CCD` | Events 0 and 2 primary-sale escrow |
| `FanStore` (`13297`, CIS-2 badge) | `2.7 CCD` | Drop 0 escrow |
| Deployment account | `12,969.416325 CCD` | Remaining test funds |

Primary-sale platform fees accrue at settlement, so `getPlatformFees` remains
`0` until `settleEvent` or `settleDrop` runs.

## Reproduce

The commands below assume `concordium-client` is installed and the deployment
account is imported as `testnet-deployer`.

```bash
CCD="concordium-client \
  --config /tmp/ccd-wallet/client-config \
  --grpc-ip grpc.testnet.concordium.com \
  --grpc-port 20000 \
  --secure"

$CCD module deploy contracts/fan-membership/concordium-out/module.wasm.v1 \
  --sender testnet-deployer --energy 150000 --no-confirm
$CCD contract init <MEMBERSHIP-MODULE-REF> --contract FanMembership \
  --parameter-binary membership-init.bin \
  --sender testnet-deployer --energy 100000 --no-confirm

$CCD module deploy contracts/fan-ticketing/concordium-out/module.wasm.v1 \
  --sender testnet-deployer --energy 200000 --no-confirm
$CCD contract init <TICKETING-MODULE-REF> --contract FanTicketing \
  --parameter-binary ticketing-init.bin \
  --sender testnet-deployer --energy 100000 --no-confirm

$CCD module deploy contracts/fan-store/concordium-out/module.wasm.v1 \
  --sender testnet-deployer --energy 250000 --no-confirm
$CCD contract init <STORE-MODULE-REF> --contract FanStore \
  --parameter-binary store-init.bin \
  --sender testnet-deployer --energy 100000 --no-confirm

# Badge-gated downstream instances, using the existing module references
$CCD contract init 4dd5f1187e4761ea32ca1128c0ed04d698bed52626dc3e4447b642ba145388d3 \
  --contract FanTicketing --parameter-json ticketing-init-badge.json \
  --schema ticketing-schema.bin --sender testnet-deployer --energy 50000 \
  --name fan-ticketing-badge --no-confirm
$CCD contract init 94b9febb84abd60f83c51fe1006859ce2c6773c7c3ec536c99fbeb7961850f15 \
  --contract FanStore --parameter-json store-init-badge.json \
  --schema store-schema.bin --sender testnet-deployer --energy 50000 \
  --name fan-store-badge --no-confirm
```

Binary encoding notes:

- `ContractAddress` is `index: u64 LE` followed by `subindex: u64 LE`.
- `Amount` is `u64 LE` microCCD.
- `Timestamp` is `u64 LE` milliseconds since the Unix epoch.
- `Option<T>` is `0x00` for `None`, or `0x01` followed by `T`.
- `TokenIdU32` is `0x04` followed by `u32 LE`.
- Strings are `u32 LE` byte length followed by UTF-8 bytes.
- The vectors used in these init parameters use a `u32 LE` length prefix.
- In JSON parameters, `Amount` is also microCCD: use `"1000000"` for `1 CCD`.
  `TokenIdU32` is a lowercase hex string of the four serialized bytes in
  little-endian order: token `0` is `"00000000"`, token `1` is `"01000000"`.

## Caveats and next steps

- One account played every role in this test. Production deployment should use
  separate admin, issuer, verifier, creator, and fan accounts, with the admin
  key held in a multisig or managed custody.
- Events 0 and 2 and drop 0 were left open to show live escrow. They can be
  settled after their sale windows close.
- The badge-gated `FanTicketing` (`13296/0`) and `FanStore` (`13297/0`) are
  wired to membership `13295/0`. The original downstream contracts remain as
  historical deployments.
- The backend signer is not yet wired to these live contracts. The next step is
  to point the TypeScript verifier/recorder at the Registry and exercise the
  same flow through the service.
- The deployed modules are not verifiable builds. Rebuild with
  `cargo concordium build --verifiable` before a production deployment.
