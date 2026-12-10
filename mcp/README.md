# Encore MCP server

Agent-facing surface for Encore. It lets an MCP client verify a fan, check an
agent badge, quote a purchase, settle an x402 CCD payment, and read the
accountability record.

This server does not run the agent. It exposes the tools an agent uses.

## Tools

| Tool | Purpose |
|---|---|
| `get_catalog` | List ticket, membership, resale, and merch services. |
| `get_verification_requirements` | Explain the fan predicates and verification flow. |
| `start_verification` | Create a Concordium Web3 ID challenge for a fan. |
| `complete_verification` | Submit the wallet presentation and receive an access token. |
| `check_agent_badge` | Resolve a CIS-8004 badge through Concordium's Agent Registry. |
| `quote_purchase` | Verify the access token, agent badge, and membership tier, create an order, return x402 requirements. |
| `purchase_ticket` | Settle the x402 payment and return the paid order plus fulfillment plan. |
| `subscribe_membership` | Same as `purchase_ticket`, restricted to membership orders. |
| `get_order` | Read an order, settlement, and fulfillment plan. |
| `get_payment_requirements` | Read the current x402 exact-scheme requirement. |
| `get_audit_record` | Read EU AI Act Article 12 style decision records. |

## Architecture

```text
ChatGPT / MCP client
        │  stdio or Streamable HTTP
        ▼
   Encore MCP server
        ├── verifier backend :8088
        │     └── Concordium Web3 ID verifier
        ├── x402 resource server :8092
        │     └── sponsored CCD settlement on Concordium testnet
        ├── Agent Registry
        │     └── check_badge / CIS-8004 owner + status
        └── local orders + audit JSONL
```

The MCP server never holds the sponsor key. It calls the x402 facilitator,
which is the only service that signs as sponsor.

## Verification flow

```text
start_verification(account)
  → challenge + statement

fan wallet signs the challenge
  → presentation

complete_verification(request_id, presentation)
  → verifier result
  → short-lived HMAC access token bound to the fan account
```

The access token is not a new proof. It is a short-lived assertion that the
verifier recorded a successful proof for that account and purpose. The token
contains the verification request ID, evidence hash, profile ID, on-chain record
ID, issue time, expiry, and a deterministic `jti` derived from the request ID and
evidence hash. `complete_verification` re-reads the verifier request before
issuing the token, so a lost response can be retried without re-running the proof.

## Commerce flow

```text
quote_purchase(service_id, fan_account, access_token, agent_badge?)
  → verifies token, agent badge, and on-chain membership tier
  → creates order with a 5-minute expiry
  → returns x402 payment requirements

purchase_ticket(order_id, payment_payload)
  → x402 facilitator verifies the sponsored CCD transfer
  → facilitator adds sponsor signature and waits for finality
  → order becomes paid
  → returns fulfillment plan
```

The x402 payment is real. The fulfillment plan names the contract and
entrypoint the platform signer must call after settlement, for example:

```json
{
  "contract": "13296,0",
  "entrypoint": "buyTicketsFor",
  "params": { "event_id": 0, "quantity": 1, "fan": "4QW..." }
}
```

Membership services declare a `profileId` and `minTier`. The MCP server calls
`HasAccess(fan, profile_id, min_tier)` on the `FanMembership` contract before
quoting. A fan without the required tier receives `membership_required`.

The demo accounts are not verified fans and do not hold the membership required
by the live contracts, so the MCP smoke test stops at paid + fulfillment plan.
Minting the ticket itself requires an authorized platform signer and a fan that
satisfies the registry and membership checks.

## EU policy and audit

Every decision is appended to `data/audit.jsonl` with:

- `audit_id`, timestamp, event, and decision
- fan account, agent badge, and badge owner
- order, service, verification request, and on-chain record IDs
- membership contract, profile ID, and tier check result
- policy block:
  - EU AI Act Article 12 + GDPR Article 30
  - automated decision flag
  - human oversight flag
  - data minimization flag
  - purpose and retention days

Events include `verification_started`, `verification_completed`,
`verification_failed`, `agent_badge_checked`, `order_quoted`, `order_paid`,
`payment_failed`, and `order_expired`.

## Run

```bash
cd mcp
npm install
npm run build
cp .env.example .env
# set MCP_ACCESS_TOKEN_SECRET and MCP_HTTP_TOKEN
set -a; . ./.env; set +a
npm start
```

For a local stdio client, set `MCP_TRANSPORT=stdio`.

For ChatGPT or another remote MCP client, use Streamable HTTP:

```text
URL:    http://127.0.0.1:8093/mcp
Header: Authorization: Bearer <MCP_HTTP_TOKEN>
```

Put the HTTP transport behind TLS and a reverse proxy before exposing it.

## Verification

```bash
npm test
```

The unit tests cover catalog integrity, order/audit persistence, access-token
signing, tampering, expiry, and malformed tokens.

Live tests:

```bash
node scripts/live-smoke.mjs   # real verifier, real badge, real 1 CCD x402 payment
node scripts/http-smoke.mjs   # Streamable HTTP transport + bearer auth
```

### Live result

Executed on testnet on `2026-12-07` (pre-remediation ticket flow):

```text
tools: 11
catalog services: 4
verification request: 349c8301d9acb1ca6e7008e59b8dd5b1 pending
empty presentation rejected as expected
badge valid: true
badge owner: 4DDvjwdcLmTy1Ar9FCKKPMiABrS261TvyXJGr4n4ypuuogXeFF
order: ord_a75b54a0-e939-4a5b-9cc8-469bb01268ba
service: ticket:event-0
amount: 1,000,000 microCCD
purchase status: paid
settlement tx: e24741468209dce90748c46055e88031091c838c5eb7f82e59d39fd9b9216210
fulfillment: buyTicketsFor 13296,0
audit events: 2 (order_quoted, order_paid)
```

Settlement: [e24741468209dce90748c46055e88031091c838c5eb7f82e59d39fd9b9216210](https://ccdexplorer.io/testnet/transaction/e24741468209dce90748c46055e88031091c838c5eb7f82e59d39fd9b9216210).

The current identity-gated membership flow has unit coverage. Re-run
`scripts/live-smoke.mjs` to produce a new settlement link for the access-token and
order-memo path. All known transaction links are consolidated in
[`submission/TX_LINKS.md`](../submission/TX_LINKS.md).

The HTTP smoke test confirmed 11 tools over Streamable HTTP and rejected an
unauthenticated request with HTTP 401.

## Security notes

- Keep `MCP_ACCESS_TOKEN_SECRET` and `MCP_HTTP_TOKEN` out of source control.
- The access token is a bearer credential. Keep its TTL short.
- Services that require `agentBadge` reject quotes without a valid CIS-8004 badge.
- `quote_purchase` requires `profileId` and `minTier` for membership services and
  fails closed if the contract call cannot be completed.
- The x402 sponsor key stays in the x402 service, not in MCP.
- The MCP server does not prove personhood itself. It delegates to the verifier
  and stores the verifier's evidence hash.
- Do not expose the HTTP transport without TLS and an authentication layer.
