import assert from "node:assert/strict";
import test from "node:test";

import { buildPaymentRequired, buildPaymentRequirements } from "../src/requirements.js";

test("builds the exact-scheme requirements with a fee payer", () => {
  const requirements = buildPaymentRequirements({
    network: "ccd:4221332d34e1694168c2a0c0b3fd0f27",
    amountMicroCcd: 2_500_000n,
    payTo: "4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU",
    feePayer: "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
    resource: "http://127.0.0.1/premium/ticket-guide",
    description: "Test resource",
    mimeType: "application/json",
    maxTimeoutSeconds: 60,
  });

  assert.equal(requirements.scheme, "exact");
  assert.equal(requirements.amount, "2500000");
  assert.equal(requirements.asset, "CCD");
  assert.deepEqual(requirements.extra, {
    feePayer: "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
  });
});

test("wraps requirements in a 402 body", () => {
  const requirements = buildPaymentRequirements({
    network: "ccd:4221332d34e1694168c2a0c0b3fd0f27",
    amountMicroCcd: 1n,
    payTo: "4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU",
    feePayer: "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
    resource: "http://127.0.0.1/premium/ticket-guide",
    description: "Test resource",
    mimeType: "application/json",
    maxTimeoutSeconds: 60,
  });

  const body = buildPaymentRequired(requirements);
  assert.equal(body.x402Version, 2);
  assert.equal(body.error, "payment_required");
  assert.equal(body.accepts[0], requirements);
});

test("rejects a non-positive amount", () => {
  assert.throws(() =>
    buildPaymentRequirements({
      network: "ccd:4221332d34e1694168c2a0c0b3fd0f27",
      amountMicroCcd: 0n,
      payTo: "4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU",
      feePayer: "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
      resource: "http://127.0.0.1/premium/ticket-guide",
      description: "Test resource",
      mimeType: "application/json",
      maxTimeoutSeconds: 60,
    }),
  );
});
