import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { auditEvent } from "../src/policy.js";
import { Store } from "../src/store.js";
import type { McpConfig } from "../src/config.js";
import type { Order } from "../src/types.js";

const CONFIG: McpConfig = {
  transport: "stdio",
  host: "127.0.0.1",
  port: 8093,
  verifierUrl: "http://127.0.0.1:8088",
  x402Url: "http://127.0.0.1:8092",
  agentRegistryUrl: "https://agent-registry-mcp.concordium.com",
  agentRegistryTimeoutMs: 1000,
  grpcHost: "grpc.testnet.concordium.com",
  grpcPort: 20000,
  grpcSecure: true,
  membershipContract: "13295,0",
  membershipContractName: "FanMembership",
  membershipTimeoutMs: 1000,
  dataDir: "",
  httpToken: null,
  accessTokenSecret: "test",
  accessTokenTtlSeconds: 300,
  orderTtlSeconds: 300,
  policyRetentionDays: 365,
};

function sampleOrder(id = "ord_test"): Order {
  return {
    order_id: id,
    status: "payment_required",
    service_id: "ticket:event-0",
    service_name: "Ticket",
    service_type: "ticket",
    fan_account: "4QWBYTfRgvULLzhp7UqR65e4p6rWbJApYBv7aeCAnCWtiJThTy",
    quantity: 1,
    amount_micro_ccd: "1000000",
    asset: "CCD",
    payment_requirements: {
      scheme: "exact",
      network: "ccd:test",
      amount: "1000000",
      asset: "CCD",
      payTo: "4rZVTeCWP6MP2BXnn4Lw63W8B4TUD4xj8rUgELHSRG4bTct3hT",
      resource: "http://127.0.0.1:8092/premium/ticket-guide",
      description: "Ticket",
      mimeType: "application/json",
      maxTimeoutSeconds: 60,
      extra: { feePayer: "3isBRhg7tcZRhfSv8yq8dVwH8VLxU7EKeTizA5FWSv7aTsAPma" },
    },
    verification: {
      request_id: "req",
      evidence_hash: "evidence",
      token_jti: "jti",
      record_id: null,
      record_tx: null,
    },
    membership: null,
    agent: { badge: null, valid: false, owner_account: null },
    fulfillment: {
      contract: "13296,0",
      entrypoint: "buyTicketsFor",
      params: { event_id: 0, quantity: 1 },
      note: "note",
    },
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 300_000).toISOString(),
    paid_at: null,
    settlement: null,
  };
}

test("persists orders and audit events", () => {
  const dir = mkdtempSync(join(tmpdir(), "encore-store-"));
  try {
    const store = new Store(dir);
    store.createOrder(sampleOrder());
    const event = auditEvent(CONFIG, {
      event: "order_quoted",
      decision: "allow",
      fanAccount: "4QWBYTfRgvULLzhp7UqR65e4p6rWbJApYBv7aeCAnCWtiJThTy",
      orderId: "ord_test",
      serviceId: "ticket:event-0",
    });
    store.appendAudit(event);

    const reloaded = new Store(dir);
    assert.equal(reloaded.getOrder("ord_test")?.status, "payment_required");
    assert.equal(reloaded.findAudit({ order_id: "ord_test" }).length, 1);
    assert.equal(reloaded.findAudit({ audit_id: event.audit_id }).length, 1);
    assert.equal(event.policy.framework, "EU AI Act Article 12 + GDPR Article 30");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("updates an order", () => {
  const dir = mkdtempSync(join(tmpdir(), "encore-store-"));
  try {
    const store = new Store(dir);
    store.createOrder(sampleOrder());
    const updated = store.updateOrder("ord_test", {
      status: "paid",
      paid_at: new Date().toISOString(),
    });
    assert.equal(updated.status, "paid");
    assert.equal(new Store(dir).getOrder("ord_test")?.status, "paid");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
