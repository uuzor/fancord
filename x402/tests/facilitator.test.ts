import assert from "node:assert/strict";
import test from "node:test";

import { buildBasicAccountSigner } from "@concordium/web-sdk";

import { Facilitator } from "../src/facilitator.js";
import {
  AMOUNT,
  FakeChain,
  MAX_TIMEOUT_SECONDS,
  OTHER,
  SPONSOR_KEY,
  paymentPayload,
  requirements,
} from "./helpers.js";

function makeFacilitator(chain: FakeChain): Facilitator {
  return new Facilitator({
    requirements: requirements(),
    chain,
    sponsorSigner: buildBasicAccountSigner(SPONSOR_KEY),
    finalityTimeoutMs: 5_000,
  });
}

test("accepts a valid sponsored CCD payment", async () => {
  const chain = new FakeChain();
  const facilitator = makeFacilitator(chain);
  const payload = await paymentPayload({ accepted: requirements() });

  const result = await facilitator.verify(payload);

  assert.equal(result.isValid, true);
  assert.equal(result.payer, "3nsRkrtQVMRtD2Wvm88gEDi6UtqdUVvRN3oGZ1RqNJ3eto8owi");
});

test("settles by adding the sponsor signature and waiting for finality", async () => {
  const chain = new FakeChain();
  const facilitator = makeFacilitator(chain);
  const payload = await paymentPayload({ accepted: requirements() });

  const result = await facilitator.settle(payload);

  assert.equal(result.success, true);
  assert.equal(result.transaction, "ab".repeat(32));
  assert.equal(chain.sent.length, 1);
  assert.deepEqual(chain.waited, { hash: "ab".repeat(32), timeoutMs: 5_000 });

  const transaction = chain.sent[0];
  assert.ok(transaction !== undefined);
  if (transaction.version !== 1) throw new Error("expected a V1 transaction");
  assert.ok(transaction.signatures.sponsor !== undefined);
  assert.ok(Object.keys(transaction.signatures.sponsor).length > 0);
});

test("rejects a transfer to the wrong recipient", async () => {
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), toAddress: OTHER }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /recipient/);
});

test("rejects a non-exact amount", async () => {
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), amount: AMOUNT + 1n }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /amount/);
});

test("rejects a transaction sponsored by another account", async () => {
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), sponsor: OTHER }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /sponsor/);
});

test("rejects a transaction without a sponsor", async () => {
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), sponsor: null }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /sponsor/);
});

test("rejects an expired transaction", async () => {
  const expirySeconds = BigInt(Math.floor(Date.now() / 1000) - 10);
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), expirySeconds }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /expired/);
});

test("rejects an expiry beyond maxTimeoutSeconds", async () => {
  const expirySeconds = BigInt(
    Math.floor(Date.now() / 1000) + MAX_TIMEOUT_SECONDS + 30,
  );
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), expirySeconds }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /maxTimeoutSeconds/);
});

test("rejects an unsigned transaction", async () => {
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), sign: false }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /signature/);
});

test("rejects an invalid sender signature", async () => {
  const chain = new FakeChain();
  chain.signatureValid = false;
  const result = await makeFacilitator(chain).verify(
    await paymentPayload({ accepted: requirements() }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /signature is invalid/);
});

test("rejects a stale nonce", async () => {
  const chain = new FakeChain();
  chain.nonce = 43n;
  const result = await makeFacilitator(chain).verify(
    await paymentPayload({ accepted: requirements() }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /nonce/);
});

test("rejects an underfunded sender", async () => {
  const chain = new FakeChain();
  chain.balance = 0n;
  const result = await makeFacilitator(chain).verify(
    await paymentPayload({ accepted: requirements() }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /balance/);
});

test("rejects accepted requirements that do not match", async () => {
  const accepted = requirements({ amount: (AMOUNT + 1n).toString() });
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted }),
  );

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /accepted/);
});

test("accepts a transfer with a memo", async () => {
  const result = await makeFacilitator(new FakeChain()).verify(
    await paymentPayload({ accepted: requirements(), memo: "order-123" }),
  );

  assert.equal(result.isValid, true);
});

test("rejects a non-string order ID", async () => {
  const payload = await paymentPayload({ accepted: requirements() });
  (payload as { orderId?: unknown }).orderId = 123;
  const result = await makeFacilitator(new FakeChain()).verify(payload);

  assert.equal(result.isValid, false);
  assert.match(result.invalidReason ?? "", /orderId/);
});
