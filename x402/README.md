# Encore x402 resource server

Concordium `exact`-scheme x402 implementation for agent-paid resources. The
server returns `402 Payment Required` with a sponsored CCD payment requirement,
verifies the client's partially signed V1 transaction, adds the facilitator's
sponsor signature, submits it, and releases the resource after finality.

This is the payment rail for agent commerce. The MCP server will call the same
facilitator for ticket and membership purchases.

## Flow

```text
agent                         resource server                 Concordium
  │ GET /premium/ticket-guide       │                              │
  │────────────────────────────────►│                              │
  │◄── 402 + accepts[] ─────────────│                              │
  │                                 │                              │
  │ builds V1 sponsored CCD transfer│                              │
  │ signs as sender                 │                              │
  │ GET + X-PAYMENT ───────────────►│                              │
  │                                 │ verify sender, recipient,    │
  │                                 │ amount, sponsor, expiry,     │
  │                                 │ nonce, balance, signature    │
  │                                 │ add sponsor signature ──────►│
  │                                 │ wait for finality ◄──────────│
  │◄── 200 + resource + settlement ─│                              │
```

The client must set `sponsor` to the facilitator account in
`accepts[].extra.feePayer`. The facilitator will not sponsor a transaction that
names any other sponsor.

## Identity gate

Payment alone is not access. When `X402_REQUIRE_ACCESS_TOKEN=true` the resource
requires the HMAC access token that the MCP server issues after Concordium Web3
ID verification:

```http
GET /premium/ticket-guide
X-Access-Token: <payload>.<signature>
X-PAYMENT: <base64 payment payload>
```

The server verifies the signature, expiry, purpose, and (when
`X402_BIND_PAYER=true`) that the payment sender equals the token subject. The
token secret must match `MCP_ACCESS_TOKEN_SECRET`.

Set `X402_BIND_PAYER=false` when an agent pays from its own account on behalf of
a fan. In that mode the MCP order ID and memo carry the binding. Do not disable
payer binding for direct resource access without another binding mechanism.

The MCP order flow asks the client to use a CCD transfer-with-memo whose memo
equals the order ID. The facilitator rejects a payload with `orderId` unless the
transaction carries a matching memo.

## API

### `GET /premium/ticket-guide`

Without `X-PAYMENT`:

```json
{
  "x402Version": 2,
  "error": "payment_required",
  "accepts": [
    {
      "scheme": "exact",
      "network": "ccd:4221332d34e1694168c2a0c0b3fd0f27",
      "amount": "1000000",
      "asset": "CCD",
      "payTo": "4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU",
      "resource": "http://127.0.0.1:8092/premium/ticket-guide",
      "description": "Verified ticket guidance for Encore agents",
      "mimeType": "application/json",
      "maxTimeoutSeconds": 60,
      "extra": {
        "feePayer": "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A"
      }
    }
  ]
}
```

With a valid `X-PAYMENT`, the response is `200` and contains the resource plus
the settlement transaction hash.

### `POST /verify`

```json
{ "paymentPayload": { "x402Version": 2, "payload": { "signedTransaction": {} } } }
```

Returns `{ "isValid": true, "payer": "..." }` or
`{ "isValid": false, "invalidReason": "..." }`. It does not settle.

### `POST /settle`

Same body as `/verify`. On success:

```json
{
  "success": true,
  "transaction": "ab...",
  "network": "ccd:4221332d34e1694168c2a0c0b3fd0f27",
  "payer": "3ns..."
}
```

### `GET /requirements`, `GET /healthz`

Read-only helpers for clients and probes.

## Verification rules

The facilitator enforces the Concordium exact scheme checks:

1. V1 sponsored transaction, parseable JSON.
2. Valid sender account address.
3. Sponsor equals `accepts[].extra.feePayer`.
4. CCD simple transfer or transfer-with-memo only.
5. If `orderId` is present, the transaction memo equals `orderId`.
6. Recipient equals `payTo`.
7. Amount equals `amount` exactly.
8. Expiry is in the future and within `maxTimeoutSeconds`.
9. Sender signature is present and valid for the sender account.
10. Nonce equals the account's next nonce.
11. Sender balance covers the transfer.
12. Sponsor is not the sender or recipient.
13. No bundled operations.

## Run

```bash
cd x402
npm install
cp .env.example .env
# Fill in X402_SPONSOR_PRIVATE_KEY, X402_PAY_TO, X402_SPONSOR_ACCOUNT, and
# X402_ACCESS_TOKEN_SECRET (the same value as MCP_ACCESS_TOKEN_SECRET).
set -a; . ./.env; set +a
npm run build
npm start
```

Health check:

```bash
curl http://127.0.0.1:8092/healthz
```

## Tests

```bash
npm test
```

The tests build real V1 sponsored transactions with `@concordium/web-sdk` and
use a fake chain for nonce, balance, signature verification, submission, and
finality. They cover the happy path and the exact-scheme rejection cases.

## Live testnet demo

The demo creates three testnet-only accounts from Concordium's test identity
provider and funds each from the testnet faucet:

- `sponsor` — pays the transaction fee
- `payer` — sends the x402 CCD payment
- `merchant` — receives the payment

Keys are written to `x402/.demo/accounts.json` with mode `600`. The directory is
gitignored. Do not use these keys on mainnet.

```bash
npm run demo:accounts   # create/reuse the three accounts and fund them
npm run demo:live       # start the server, pay 1 CCD, wait for finality
```

`npm run demo:live` writes the sponsor key into `x402/.demo/x402.env` (mode
`600`), starts the resource server, and runs `scripts/live-pay.mjs`.

### Live result

Executed on testnet on `2026-12-09`:

```text
resource:  http://127.0.0.1:8092/premium/ticket-guide
amount:    1.000000 CCD
payer:     4QWBYTfRgvULLzhp7UqR65e4p6rWbJApYBv7aeCAnCWtiJThTy
merchant:  4rZVTeCWP6MP2BXnn4Lw63W8B4TUD4xj8rUgELHSRG4bTct3hT
sponsor:   3isBRhg7tcZRhfSv8yq8dVwH8VLxU7EKeTizA5FWSv7aTsAPma
tx:        9c0a66cf8397863e5bc0ee68011ed1520dca2638817367ef00a218193ea5b581
status:    finalized
explorer:  https://ccdexplorer.io/testnet/transaction/9c0a66cf8397863e5bc0ee68011ed1520dca2638817367ef00a218193ea5b581
```

On-chain outcome:

- payer balance `20,000,000,000 → 19,999,000,000` microCCD
- merchant balance `20,000,000,000 → 20,001,000,000` microCCD
- sponsor paid the fee: `6,271,420` microCCD
- transaction type: `transfer`
- transfer amount: `1,000,000` microCCD

The facilitator verified the sender signature, nonce, balance, recipient,
amount, sponsor, and expiry before adding the sponsor signature and submitting.

## Security notes

- The sponsor key is the highest-value secret in this service. Use KMS/HSM in
  production and never expose it to the MCP client.
- Validate `payTo`, amount, sponsor, and expiry before signing as sponsor.
- The facilitator rejects transactions where the sponsor is the sender or
  recipient.
- Keep `maxTimeoutSeconds` short. A longer window increases replay and
  stale-quote risk.
- x402 payment verification is not the same as order authorization. The
  facilitator now enforces the optional `orderId` memo, but the commerce layer
  still owns idempotency and fulfillment.
- Access tokens are bearer credentials. Use short TTLs, TLS, and a secret shared
  only with the MCP server.
- `X402_REQUIRE_ACCESS_TOKEN=false` disables the identity gate. Use it only for
  isolated demos, never for a public resource.
