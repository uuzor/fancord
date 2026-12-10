# Fan verifier backend

TypeScript implementation of the off-chain half of Concordium ID / Web3 ID verification for the fan-network contracts.

The chain never sees a zero-knowledge proof. The backend:

1. issues a fresh challenge and the statement to prove,
2. asks the Concordium verifier to check the wallet's presentation,
3. checks that the proof is bound to the account that requested it,
4. checks the issuer against the approved IDP / Web3 ID issuer list,
5. sends the result to the [signer service](../signer/README.md), which records it through `FanRegistry.recordFanVerification`.

```
frontend / wallet          backend                  signer              Concordium
─────────────────          ───────                  ──────              ──────────
POST /requests ──────────► create challenge
                           store pending request
◄──────── challenge ──────
request proof in wallet
◄────── presentation ─────
POST /requests/{id}/verify ► POST /v0/verify ─────────────────────────► verifier
                            compare challenge + statement
                            check account binding
                            check issuer allowlist
                            POST /record-fan-verification ───────────► validate + sign
                                                                        │
                                                                        └─ recordFanVerification ─► FanRegistry
◄──────── recorded ────────
```

## Runtime

- Node.js 24 or newer.
- No runtime dependencies. The service uses `node:http`, `fetch`, `node:crypto`, and `node:sqlite`.
- TypeScript and `@types/node` are dev dependencies only.

```bash
cd backend
npm install
cp .env.example .env
set -a; . ./.env; set +a
npm run build
npm start
```

TypeScript watch build (run `npm start` in another terminal):

```bash
npm run dev
```

Health check:

```bash
curl http://127.0.0.1:8088/healthz
```

## Project layout

```text
backend/
  src/
    config.ts       environment parsing
    errors.ts       API and verifier error types
    models.ts       request/status shapes
    statements.ts   fan and manager proof statements
    store.ts        SQLite challenge store
    verifier.ts     Concordium /v0/verify client
    recorder.ts     file, HTTP signer, and concordium-client recorders
    service.ts      request -> verify -> record orchestration
    http-app.ts     node:http routes
    index.ts        process entry point
  tests/
    flow.test.ts    integration tests
```

## Wallet proof examples

The frontend side of this flow is demonstrated in the Concordium browser-wallet
examples:

- [`id-proof.html`](https://github.com/Concordium/concordium-browser-wallet/blob/main/examples/wallet-api/id-proof.html)
  uses `provider.requestIdProof(account, statement, challenge)`.
- [`web3-id.html`](https://github.com/Concordium/concordium-browser-wallet/blob/main/examples/wallet-api/web3-id.html)
  uses `provider.requestVerifiablePresentation(challenge, statement)`.

The backend returns the `challenge` and `statement` in `wallet_request`; the
wallet returns the presentation to the backend's `/verify` endpoint. The signer
service is downstream of that exchange and never sees the proof.

## What is on chain and what is not

| Item | On chain | Off chain |
|---|---|---|
| Fan account address | Yes | |
| Verified yes/no and expiry | Yes | |
| Verifier that recorded it | Yes | |
| Date of birth, country, name | No | ID provider only |
| Zero-knowledge proof | No | Verifier only |
| Verifier result / evidence hash | Hash only | Backend audit record |
| Club-manager credential | No | Manager's wallet |
| Club attestation from issuer | Yes, through `attestProfile` | Issuer review |

## API

### Create a verification request

```http
POST /v1/verification/requests
Content-Type: application/json

{
  "account": "2yWkbp92JL9LYVmxgP1QfTDsJs9sMLAWJBYMy8md3SQz5ErzEd",
  "purpose": "fan"
}
```

For a club manager:

```json
{
  "account": "2yWkbp92JL9LYVmxgP1QfTDsJs9sMLAWJBYMy8md3SQz5ErzEd",
  "purpose": "club_manager",
  "profile_id": 1
}
```

Response:

```json
{
  "request_id": "9f3c...",
  "account": "2yWkbp...",
  "purpose": "fan",
  "profile_id": null,
  "status": "pending",
  "challenge": "4de5...",
  "statement": [
    {
      "type": "AttributeInRange",
      "attributeTag": "dob",
      "lower": "19000101",
      "upper": "20081207"
    },
    {
      "type": "AttributeNotInSet",
      "attributeTag": "countryOfResidence",
      "set": ["KP", "IR", "SY", "CU"]
    }
  ],
  "wallet_request": {
    "request_id": "9f3c...",
    "challenge": "4de5...",
    "statement": ["..."],
    "network": "testnet",
    "expires_at": 1760000000
  }
}
```

The frontend passes `wallet_request.challenge` and `wallet_request.statement` to the wallet. For a Concordium ID proof this is the `challenge` and statement passed to `requestVerifiablePresentation`. For a Web3 ID v1 proof, wrap the same values in the credential-statement shape required by the wallet SDK.

### Verify a presentation

```http
POST /v1/verification/requests/{request_id}/verify
Content-Type: application/json

{
  "presentation": {
    "...": "the VerifiablePresentation returned by the wallet"
  }
}
```

The backend forwards the presentation to the Concordium verifier, then checks:

- the verifier's `request.challenge` equals the stored challenge,
- the verifier's `request.statement` equals the stored statement,
- the proof is bound to the requested account,
- the credential issuer is approved for the purpose.

Success:

```json
{
  "status": "recorded",
  "request_id": "9f3c...",
  "account": "2yWkbp...",
  "purpose": "fan",
  "profile_id": null,
  "evidence_hash": "a1b2...",
  "record": {
    "audit_id": "audit_...",
    "recorder": "file"
  }
}
```

### Read a request

```http
GET /v1/verification/requests/{request_id}
```

### Read the public policy

```http
GET /v1/config
```

Returns the network, minimum age, restricted countries, allowed IDP indices,
allowed Web3 issuers, account-binding flag, and challenge/record TTLs. MCP clients
use this endpoint so verification requirements are not hard-coded twice.

## Failure cases

| HTTP | Code | Meaning |
|---:|---|---|
| 400 | `invalid_account` | Account is not a 50-character Concordium address |
| 400 | `invalid_purpose` | Purpose is not `fan` or `club_manager` |
| 400 | `profile_id_required` | Manager request has no profile ID |
| 400 | `invalid_presentation` | Presentation is missing or not an object |
| 400 | `challenge_mismatch` | Verifier response is for a different challenge |
| 400 | `statement_mismatch` | Verifier response is for a different statement |
| 400 | `no_credentials` | No verifiable credentials in the presentation |
| 400 | `verifier_rejected` | Concordium verifier rejected the proof |
| 403 | `account_mismatch` | Proof is not bound to the requesting account |
| 403 | `untrusted_issuer` | IDP or Web3 ID issuer is not approved |
| 403 | `missing_identity_credential` | Manager proof has no Concordium ID credential |
| 404 | `request_not_found` | Unknown request ID |
| 409 | `request_already_used` | Proof already recorded; replay rejected |
| 409 | `request_in_progress` | Concurrent verification already started |
| 409 | `request_failed` | Request already failed; create a new one |
| 409 | `request_record_failed` | Proof valid but recording failed; create a new one |
| 410 | `request_expired` | Challenge TTL elapsed |
| 501 | `web3_issuer_allowlist_not_configured` | Manager flow enabled without allowed issuers |
| 501 | `manager_statement_not_configured` | Manager statement is missing |
| 502 | `verifier_unavailable` | Verifier could not be reached |
| 502 | `verifier_malformed` | Verifier returned an unexpected response |
| 502 | `record_failed` | On-chain / signer recording failed |

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `FAN_VERIFIER_HOST` | `127.0.0.1` | Listen host |
| `FAN_VERIFIER_PORT` | `8088` | Listen port |
| `FAN_VERIFIER_NETWORK` | `testnet` | `testnet` or `mainnet` |
| `FAN_VERIFIER_URL` | hosted testnet verifier | Verifier endpoint |
| `FAN_VERIFIER_TIMEOUT_SECONDS` | `10` | Verifier timeout |
| `FAN_VERIFIER_CHALLENGE_TTL_SECONDS` | `300` | Challenge lifetime |
| `FAN_VERIFIER_VERIFICATION_TTL_DAYS` | `30` | On-chain record lifetime |
| `FAN_VERIFIER_MIN_AGE` | `18` | Age proof threshold |
| `FAN_VERIFIER_RESTRICTED_COUNTRIES` | `KP,IR,SY,CU` | Residence non-membership set |
| `FAN_VERIFIER_ALLOWED_IDP_INDICES` | `0..7` | Approved Concordium IDP indices |
| `FAN_VERIFIER_ALLOWED_WEB3_ISSUERS` | empty | Approved Web3 ID issuer DIDs |
| `FAN_VERIFIER_REQUIRE_ACCOUNT_BINDING` | `true` | Require proof-to-account binding |
| `FAN_VERIFIER_MANAGER_STATEMENT_JSON` | empty | Manager proof statement |
| `FAN_VERIFIER_CORS_ORIGIN` | `*` | CORS origin for the frontend |
| `FAN_VERIFIER_DB` | `data/verifier.sqlite3` | Challenge/audit database |
| `FAN_VERIFIER_AUDIT_FILE` | `data/verifications.jsonl` | File recorder output |
| `FAN_VERIFIER_RECORDER` | `file` | `file`, `http`, or `concordium-client` |
| `FAN_VERIFIER_RECORD_URL` | empty | Signer service endpoint for `http` recorder |
| `FAN_VERIFIER_RECORD_TOKEN` | empty | Bearer token shared with the signer service |
| `FAN_VERIFIER_REGISTRY_CONTRACT` | empty | Registry contract index for `concordium-client` |
| `FAN_VERIFIER_SENDER` | empty | Verifier account name/address for `concordium-client` |
| `FAN_VERIFIER_CLIENT_BIN` | `concordium-client` | CLI binary |
| `FAN_VERIFIER_CLIENT_GRPC_HOST` | empty | Optional gRPC host |
| `FAN_VERIFIER_CLIENT_GRPC_PORT` | empty | Optional gRPC port |
| `FAN_VERIFIER_CLIENT_ENERGY` | `10000` | Energy for the registry update |

## Recorders

### `file` — demo only

Writes a JSONL audit record. It does **not** update FanRegistry. Use it to test the proof flow without spending testnet CCD.

### `http` — recommended production shape

Posts the verified result to a signer service:

```json
{
  "request_id": "9f3c...",
  "account": "2yWkbp...",
  "purpose": "fan",
  "profile_id": null,
  "verified_at": "2026-01-01T00:00:00Z",
  "expires_at": "2026-01-31T00:00:00Z",
  "evidence_hash": "a1b2...",
  "verifier_url": "https://web3id-verifier.testnet.concordium.com/v0/verify",
  "challenge": "4de5..."
}
```

The [signer service](../signer/README.md) holds the verifier key and branches on
`purpose`:

```text
fan:
  FanRegistry.recordFanVerification
  parameter: 32-byte account address || u64 expires_at (milliseconds)
  sender: the approved verifier account

club_manager:
  FanRegistry.attestProfile
  parameter: u64 profile_id || Option<Timestamp>
  sender: the profile issuer or the registry admin
```

This keeps the verifier key out of the public-facing backend. Point the backend at
it with:

```bash
FAN_VERIFIER_RECORDER=http
FAN_VERIFIER_RECORD_URL=http://127.0.0.1:8090/record-fan-verification
FAN_VERIFIER_RECORD_TOKEN=<same value as SIGNER_TOKEN>
```

### `concordium-client` — legacy local demo

The built-in CLI recorder is kept for local experiments only. It does not
implement the binary parameter encoding or non-interactive password handling
used by the signer service. Use the `http` recorder for testnet or production.

## Scope: generic verifier flow vs Verify & Access anchors

This service uses the generic Web3 ID verifier endpoint (`/v0/verify`) and a local challenge store. It does **not** create Concordium Verification Request Anchors (VRA) or Verification Audit Anchors (VAA). Replay protection is local: a single-use challenge with a short TTL, plus the proof binding checked by the verifier. The on-chain record is `FanRegistry.recordFanVerification`.

If you want Concordium's anchored Verify & Access flow, replace the request/verify adapter with that API. The rest of this service — issuer allowlists, account binding, evidence hashing, and the recorder — stays the same.

## Security notes

- Challenges are 32 random bytes, single-use, and expire after the configured TTL.
- SQLite operations are synchronous, so the `pending -> verifying` transition is atomic within the Node process. Run one process per database, or move the transition to a transactional store if you scale horizontally.
- The verifier response is preferred for account binding. Credential DIDs are ignored; only account DIDs or raw account addresses satisfy the check. If the verifier does not echo an account identifier, the presentation holder is used as the fallback.
- The backend compares the verifier's challenge and statement to the stored values. It does not trust the presentation's own claims.
- Issuer trust is an explicit allowlist of IDP indices and Web3 ID issuer contract DIDs. The verifier's cryptography does not decide whether you trust an issuer.
- The audit record stores the evidence hash, not the raw proof or personal attributes.
- The hosted Concordium verifier means you trust Concordium's verifier operation. For production, run your own verifier and pin its URL.
- Put this service behind HTTPS, add authentication/rate limiting, and do not expose the signer webhook publicly.

## Live testnet acceptance

On `2026-12-08`, the backend -> signer -> `FanRegistry` path was exercised
against testnet with the deployment account:

| Item | Value |
|---|---|
| Verification request | `c676fd746bcac6a2e34b499a4ca541cf` |
| Challenge | `e55ab78d4b72da66717226a370f6fa960b0049636c4ddf69065a19c8a9e18279` |
| Evidence hash | `fefa23a5930223e66582acb2a7e96ac6318d6eb6b951fb07a286721019b3f31e` |
| Signer transaction | `0d6e9fedf8bf6590349d3918d32960f3f597fb097137c1ae0b08ef439a7e1363` |
| Registry result | `isVerifiedFan` = `true`; expiry `2027-01-07T01:14:36Z` |
| Membership subscription | `dbb1e3e89ef0fa7ad96b0b427718099f2ce1e56dc5fcf0d80aab4412b5a3531c` |
| Badge result | token `00000000` (existing token reused), `balanceOf` = `1`, `hasAccess` = `true` |

The request was created through the HTTP API, the backend validated the
verifier response, the signer submitted `recordFanVerification`, and the
resulting `FanVerified` event was confirmed on chain. A replay of the same
request returned `409 request_already_used`.

This run used a local verifier stub that echoed the requested challenge and
statement and returned an approved IDP credential bound to the requesting
account. That exercises the backend orchestration, account binding, issuer
allowlist, signer, and on-chain record. It does not exercise the zero-knowledge
proof cryptography. The remaining step is to repeat the same request with a
real wallet presentation against the hosted or self-hosted verifier.

### Club-manager attestation acceptance

The same backend and signer were then exercised for a profile attestation. The
manager proof carried both an IDP credential and a Web3 ID credential from an
approved issuer. Profile `1` was revoked first so it could be attested again:

| Item | Value |
|---|---|
| Revoke transaction | `92c8d779b790aec5bd944493c5e41fdbe2524d2af9ac5c2e139cdee20c9157b1` |
| Verification request | `c8ba7ea23581480b0bbbf2896235d0b0` |
| Challenge | `15a94e98e8a730f4a074405594b328a2e9eeb07014e214fae9f10507e7eae372` |
| Evidence hash | `d6728ec72d30ca970ead0a556c7e79c2151fc1ef006edc4b99d6c40df27d6956` |
| Signer transaction | `3a226940d3a15638db0f720121097ffd0a4537cef09725f8f44ecd1935e495dc` |
| On-chain call | `FanRegistry.attestProfile(profile_id = 1, expires_at = 2027-01-07T01:27:06Z)` |
| Registry result | `ProfileAttested`; `isVerifiedProfile(1)` = `true` |

The profile is active again with expiry `2027-01-07T01:27:06Z`. A replay of the
same manager request returned `409 request_already_used`. A second request using
a different account and the same profile was rejected by the signer with
`account ... does not own profile 1`, before any chain transaction.

This run also used the local verifier stub. The backend's manager allowlist,
dual-credential check, signer branch, profile-owner check, `attestProfile`
encoding, and registry state transition are live; the zero-knowledge proof
itself still needs a real wallet presentation.

## What still needs validation against testnet

- A real wallet presentation against the hosted or self-hosted verifier. The
  live acceptance run used a local verifier stub.
- The exact Web3 ID v1 presentation-request wrapper for the manager statement.
- The verifier response fields that carry the account binding for your wallet/SDK version.
- Whether your deployment should use the hosted verifier or a self-hosted verifier.

The on-chain parameter encoding is no longer open. The signer writes
`AccountAddress || Timestamp` for fan records and
`ProfileId || Option<Timestamp>` for profile attestations. Both encodings have
unit tests, and live acceptance runs verified the results through
`FanRegistry.isVerifiedFan` and `FanRegistry.isVerifiedProfile`.

The service is structured so those are configuration/adapter changes, not rewrites of the flow.

## Tests

```bash
cd backend
npm test
```

The suite covers the happy path, replay, expiry, challenge and statement mismatch, account mismatch, untrusted IDP, verifier rejection, verifier outage, record failure, invalid bodies, missing requests, HTTP signer recording, and the manager IDP + Web3 ID flow.

The signer service has its own tests:

```bash
cd signer
npm test
npm run test:acceptance  # opt-in; submits a real testnet transaction
```
