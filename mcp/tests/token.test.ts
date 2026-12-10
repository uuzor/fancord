import assert from "node:assert/strict";
import test from "node:test";

import { TokenError, signAccessToken, tokenId, verifyAccessToken } from "../src/token.js";
import type { AccessTokenClaims } from "../src/types.js";

const SECRET = "test-secret";

function claims(overrides: Partial<AccessTokenClaims> = {}): AccessTokenClaims {
  const now = Math.floor(Date.now() / 1000);
  return {
    sub: "4QWBYTfRgvULLzhp7UqR65e4p6rWbJApYBv7aeCAnCWtiJThTy",
    purpose: "fan",
    profile_id: 1,
    evidence_hash: "evidence",
    request_id: "request",
    record_id: "record",
    record_tx: null,
    iat: now,
    exp: now + 300,
    jti: "jti",
    ...overrides,
  };
}

test("signs and verifies an access token", () => {
  const token = signAccessToken(claims(), SECRET);
  const decoded = verifyAccessToken(token, SECRET);
  assert.equal(decoded.sub, "4QWBYTfRgvULLzhp7UqR65e4p6rWbJApYBv7aeCAnCWtiJThTy");
  assert.equal(decoded.profile_id, 1);
});

test("rejects a tampered token", () => {
  const token = signAccessToken(claims(), SECRET);
  const [payload] = token.split(".");
  assert.throws(
    () => verifyAccessToken(`${payload}.bad`, SECRET),
    (error: unknown) => error instanceof TokenError && error.code === "invalid_token",
  );
});

test("rejects an expired token", () => {
  const token = signAccessToken(claims({ exp: 10 }), SECRET);
  assert.throws(
    () => verifyAccessToken(token, SECRET, 20),
    (error: unknown) => error instanceof TokenError && error.code === "token_expired",
  );
});

test("rejects a malformed token", () => {
  assert.throws(
    () => verifyAccessToken("not-a-token", SECRET),
    (error: unknown) => error instanceof TokenError && error.code === "invalid_token",
  );
});

test("derives a deterministic token id from request and evidence", () => {
  assert.equal(tokenId("request", "evidence"), tokenId("request", "evidence"));
  assert.notEqual(tokenId("request", "evidence"), tokenId("request", "other"));
});

test("rejects a token without a purpose claim", () => {
  const { purpose: _purpose, ...rest } = claims();
  const token = signAccessToken(rest as AccessTokenClaims, SECRET);
  assert.throws(
    () => verifyAccessToken(token, SECRET),
    (error: unknown) => error instanceof TokenError && error.code === "invalid_token",
  );
});
