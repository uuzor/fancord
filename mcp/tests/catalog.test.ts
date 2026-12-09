import assert from "node:assert/strict";
import test from "node:test";

import { CATALOG, findService } from "../src/catalog.js";

test("catalog has unique ids and CCD prices", () => {
  const ids = new Set(CATALOG.map((service) => service.id));
  assert.equal(ids.size, CATALOG.length);
  for (const service of CATALOG) {
    assert.equal(service.asset, "CCD");
    assert.ok(BigInt(service.priceMicroCcd) > 0n);
    assert.ok(service.fulfillment.contract.length > 0);
  }
});

test("finds a service by id", () => {
  assert.equal(findService("ticket:event-0")?.type, "ticket");
  assert.equal(findService("missing"), undefined);
});
