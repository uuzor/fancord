# Fan network signer

Small HTTP service that owns the `FanRegistry` verifier key and submits
`recordFanVerification` transactions. It is deliberately separate from the
verifier backend: the backend decides whether a proof is valid, while this
service decides how the result reaches the chain.

```text
verifier backend                 signer                     Concordium
────────────────                 ──────                     ──────────
POST /record-fan-verification ─► validate + encode
                                 concordium-client update ─► FanRegistry
◄──────── { tx_hash } ────────── wait for finalization
```

## Endpoint

### `POST /record-fan-verification`

Requires `Authorization: Bearer $SIGNER_TOKEN`.

```json
{
  "account": "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
  "expires_at": "2027-01-06T23:03:43.000Z"
}
```

`expires_at` may also be a Unix timestamp in milliseconds. The response is:

```json
{
  "tx_hash": "5f52...",
  "audit_id": "e3b0..."
}
```

The endpoint returns `400` for an invalid address or expired timestamp, `401`
for a missing/incorrect bearer token, and `502` when the chain submission
fails.

### `GET /healthz`

Public liveness check.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `SIGNER_HOST` | `127.0.0.1` | Listener host |
| `SIGNER_PORT` | `8090` | Listener port |
| `SIGNER_TOKEN` | required | Bearer token shared with the backend |
| `SIGNER_REGISTRY_CONTRACT` | `13291` | `FanRegistry` contract index |
| `SIGNER_SENDER` | required | Approved issuer account that sends the transaction |
| `SIGNER_CLIENT_BIN` | `concordium-client` | Concordium client binary |
| `SIGNER_CLIENT_CONFIG` | empty | Client config directory |
| `SIGNER_GRPC_IP` | `grpc.testnet.concordium.com` | Node gRPC host |
| `SIGNER_GRPC_PORT` | `20000` | Node gRPC port |
| `SIGNER_SECURE` | `true` | Use TLS for gRPC |
| `SIGNER_ENERGY` | `20000` | Maximum transaction energy |
| `SIGNER_TIMEOUT_MS` | `180000` | Submission timeout |
| `SIGNER_PASSWORD` | required | Password for the encrypted sender key |

## Run

```bash
cd signer
npm install
cp .env.example .env
# Fill in SIGNER_TOKEN, SIGNER_SENDER, SIGNER_CLIENT_CONFIG, and SIGNER_PASSWORD.
set -a; . ./.env; set +a
npm run build
npm start
```

Point the verifier backend at it:

```bash
FAN_VERIFIER_RECORDER=http
FAN_VERIFIER_RECORD_URL=http://127.0.0.1:8090/record-fan-verification
FAN_VERIFIER_RECORD_TOKEN=$SIGNER_TOKEN
```

## Tests

Unit tests use a fake submitter and do not touch the chain:

```bash
npm test
```

The acceptance test is opt-in because it submits a real testnet transaction:

```bash
SIGNER_ACCEPTANCE=1 \
SIGNER_TOKEN=test-signer-token \
SIGNER_SENDER=testnet-deployer \
SIGNER_CLIENT_BIN=/path/to/concordium-client \
SIGNER_CLIENT_CONFIG=/path/to/client-config \
SIGNER_PASSWORD=... \
npm run test:acceptance
```

It generates a fresh account address, calls the signer, waits for
finalization, and verifies `FanRegistry.isVerifiedFan` returns `true`.

## Where the wallet examples fit

The [Concordium browser-wallet examples](https://github.com/Concordium/concordium-browser-wallet/tree/main/examples/wallet-api)
show the frontend side of the same flow. `id-proof.html` uses
`provider.requestIdProof(...)`; `web3-id.html` uses
`provider.requestVerifiablePresentation(...)`. Those calls produce the
presentation that the verifier backend checks. The signer never sees that
presentation; it only receives the verified account and expiry.

## Security notes

This service is a local/testnet signer. For production, replace the
`concordium-client` submitter with a KMS/HSM-backed signer, keep the verifier
key outside both the backend and the web frontend, and restrict the listener to
a private network.
