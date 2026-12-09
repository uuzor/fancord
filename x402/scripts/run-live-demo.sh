#!/usr/bin/env bash
# End-to-end testnet demo: create/reuse demo accounts, start the resource
# server, pay 1 CCD via x402, wait for finality, and print the settlement.
set -euo pipefail
cd "$(dirname "$0")/.."

node scripts/create-demo-accounts.mjs

node --input-type=commonjs - <<'NODE'
const fs = require('node:fs');
const state = JSON.parse(fs.readFileSync('.demo/accounts.json', 'utf8'));
const env = {
  X402_HOST: '127.0.0.1',
  X402_PORT: '8092',
  X402_NETWORK: 'testnet',
  X402_PAY_TO: state.accounts.merchant.address,
  X402_SPONSOR_ACCOUNT: state.accounts.sponsor.address,
  X402_SPONSOR_PRIVATE_KEY: state.accounts.sponsor.privateKey,
  X402_RESOURCE_PATH: '/premium/ticket-guide',
  X402_PRICE_MICRO_CCD: '1000000',
  X402_MAX_TIMEOUT_SECONDS: '60',
  X402_GRPC_IP: 'grpc.testnet.concordium.com',
  X402_GRPC_PORT: '20000',
  X402_SECURE: 'true',
  X402_ACCESS_TOKEN_SECRET: 'x402-live-demo-access-secret',
  X402_REQUIRE_ACCESS_TOKEN: 'true',
  X402_BIND_PAYER: 'true',
};
fs.writeFileSync(
  '.demo/x402.env',
  Object.entries(env).map(([key, value]) => `${key}=${value}`).join('\n') + '\n',
  { mode: 0o600 },
);
NODE

set -a
. .demo/x402.env
set +a

node dist/src/index.js > .demo/x402-server.log 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8092/healthz >/dev/null; then break; fi
  sleep 1
done

node scripts/live-pay.mjs
