import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { buildBasicAccountSigner } from "@concordium/web-sdk";

import { signAccessToken, type AccessTokenOptions } from "../src/access.js";
import { Facilitator } from "../src/facilitator.js";
import { encodePaymentPayload } from "../src/payment.js";
import { createX402Server } from "../src/server.js";
import { FakeChain, SENDER, SPONSOR_KEY, paymentPayload, requirements } from "./helpers.js";

async function withServer(
  callback: (baseUrl: string, chain: FakeChain) => Promise<void>,
  accessToken: AccessTokenOptions | null = null,
): Promise<void> {
  const chain = new FakeChain();
  const req = requirements();
  const facilitator = new Facilitator({
    requirements: req,
    chain,
    sponsorSigner: buildBasicAccountSigner(SPONSOR_KEY),
    finalityTimeoutMs: 5_000,
  });
  const server = createX402Server({
    facilitator,
    requirements: req,
    resourcePath: "/premium/ticket-guide",
    resource: () => ({ guide: "verified-ticket-guidance" }),
    host: "127.0.0.1",
    port: 0,
    accessToken,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await callback(`http://127.0.0.1:${address.port}`, chain);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("returns 402 with exact-scheme requirements when unpaid", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/premium/ticket-guide`);
    const body = (await response.json()) as {
      x402Version: number;
      error: string;
      accepts: Array<Record<string, unknown>>;
    };

    assert.equal(response.status, 402);
    assert.equal(body.x402Version, 2);
    assert.equal(body.error, "payment_required");
    assert.equal(body.accepts[0]?.scheme, "exact");
    assert.equal(body.accepts[0]?.network, "ccd:4221332d34e1694168c2a0c0b3fd0f27");
    assert.equal(body.accepts[0]?.asset, "CCD");
    assert.equal(body.accepts[0]?.amount, "1000000");
    assert.deepEqual(body.accepts[0]?.extra, {
      feePayer: "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A",
    });
  });
});

test("returns the resource after a valid x402 payment", async () => {
  await withServer(async (baseUrl, chain) => {
    const payload = await paymentPayload({ accepted: requirements() });
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: { "X-PAYMENT": encodePaymentPayload(payload) },
    });
    const body = (await response.json()) as {
      resource: { guide: string };
      settlement: { success: boolean; transaction: string };
    };

    assert.equal(response.status, 200);
    assert.equal(body.resource.guide, "verified-ticket-guidance");
    assert.equal(body.settlement.success, true);
    assert.equal(body.settlement.transaction, "ab".repeat(32));
    assert.equal(chain.sent.length, 1);
  });
});

test("rejects a malformed X-PAYMENT header", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: { "X-PAYMENT": "not-base64" },
    });
    const body = (await response.json()) as { error: { code: string } };

    assert.equal(response.status, 400);
    assert.equal(body.error.code, "invalid_payment_header");
  });
});

test("POST /verify reports an invalid payment without settling", async () => {
  await withServer(async (baseUrl, chain) => {
    const payload = await paymentPayload({ accepted: requirements(), amount: 2_000_000n });
    const response = await fetch(`${baseUrl}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentPayload: payload }),
    });
    const body = (await response.json()) as { isValid: boolean; invalidReason: string };

    assert.equal(response.status, 200);
    assert.equal(body.isValid, false);
    assert.match(body.invalidReason, /amount/);
    assert.equal(chain.sent.length, 0);
  });
});

test("POST /settle settles a valid payment", async () => {
  await withServer(async (baseUrl, chain) => {
    const payload = await paymentPayload({ accepted: requirements() });
    const response = await fetch(`${baseUrl}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentPayload: payload }),
    });
    const body = (await response.json()) as { success: boolean; transaction: string };

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.transaction, "ab".repeat(32));
    assert.equal(chain.sent.length, 1);
  });
});


const ACCESS_SECRET = "access-secret";

function accessToken(sub = SENDER): string {
  const now = Math.floor(Date.now() / 1000);
  return signAccessToken(
    {
      sub,
      purpose: "fan",
      iat: now,
      exp: now + 300,
      jti: "test-jti",
    },
    ACCESS_SECRET,
  );
}

const ACCESS_OPTIONS: AccessTokenOptions = {
  secret: ACCESS_SECRET,
  required: true,
  bindPayer: true,
  purpose: "fan",
};

test("requires an access token when configured", async () => {
  await withServer(async (baseUrl) => {
    const payload = await paymentPayload({ accepted: requirements() });
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: { "X-PAYMENT": encodePaymentPayload(payload) },
    });
    const body = (await response.json()) as { error: { code: string } };
    assert.equal(response.status, 401);
    assert.equal(body.error.code, "access_token_required");
  }, ACCESS_OPTIONS);
});

test("rejects a payment sender that does not match the access token", async () => {
  await withServer(async (baseUrl, chain) => {
    const payload = await paymentPayload({ accepted: requirements() });
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: {
        "X-PAYMENT": encodePaymentPayload(payload),
        "X-Access-Token": accessToken("4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU"),
      },
    });
    const body = (await response.json()) as { error: { code: string } };
    assert.equal(response.status, 403);
    assert.equal(body.error.code, "payer_mismatch");
    assert.equal(chain.sent.length, 0);
  }, ACCESS_OPTIONS);
});

test("releases the resource when the access token matches the payer", async () => {
  await withServer(async (baseUrl, chain) => {
    const payload = await paymentPayload({ accepted: requirements() });
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: {
        "X-PAYMENT": encodePaymentPayload(payload),
        "X-Access-Token": accessToken(),
      },
    });
    const body = (await response.json()) as {
      access: { sub: string };
      settlement: { success: boolean };
    };
    assert.equal(response.status, 200);
    assert.equal(body.access.sub, SENDER);
    assert.equal(body.settlement.success, true);
    assert.equal(chain.sent.length, 1);
  }, ACCESS_OPTIONS);
});

test("rejects a payment that claims an order without a memo", async () => {
  await withServer(async (baseUrl) => {
    const payload = await paymentPayload({ accepted: requirements() });
    payload.orderId = "ord_test";
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: { "X-PAYMENT": encodePaymentPayload(payload) },
    });
    const body = (await response.json()) as { error: { message: string } };
    assert.equal(response.status, 402);
    assert.match(body.error.message, /memo/);
  });
});

test("accepts a payment bound to an order by memo", async () => {
  await withServer(async (baseUrl, chain) => {
    const payload = await paymentPayload({
      accepted: requirements(),
      memo: "ord_test",
    });
    payload.orderId = "ord_test";
    const response = await fetch(`${baseUrl}/premium/ticket-guide`, {
      headers: { "X-PAYMENT": encodePaymentPayload(payload) },
    });
    assert.equal(response.status, 200);
    assert.equal(chain.sent.length, 1);
  });
});
