import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import type { AccessTokenClaims } from "./types.js";

export class TokenError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "TokenError";
  }
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function tokenId(requestId: string, evidenceHash: string | null): string {
  return createHash("sha256")
    .update(`${requestId}:${evidenceHash ?? ""}`)
    .digest("hex");
}

export function signAccessToken(claims: AccessTokenClaims, secret: string): string {
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  return `${payload}.${signature(payload, secret)}`;
}

export function verifyAccessToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): AccessTokenClaims {
  const [payload, supplied] = token.split(".");
  if (payload === undefined || supplied === undefined || token.split(".").length !== 2) {
    throw new TokenError("Access token is malformed.", "invalid_token");
  }

  const expected = signature(payload, secret);
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    throw new TokenError("Access token signature is invalid.", "invalid_token");
  }

  let claims: AccessTokenClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AccessTokenClaims;
  } catch {
    throw new TokenError("Access token payload is invalid.", "invalid_token");
  }

  if (
    typeof claims.sub !== "string" ||
    typeof claims.exp !== "number" ||
    typeof claims.iat !== "number" ||
    typeof claims.purpose !== "string" ||
    typeof claims.jti !== "string"
  ) {
    throw new TokenError("Access token is missing required claims.", "invalid_token");
  }
  if (claims.exp <= nowSeconds) {
    throw new TokenError("Access token has expired.", "token_expired");
  }
  if (claims.iat > nowSeconds + 60) {
    throw new TokenError("Access token was issued in the future.", "invalid_token");
  }
  return claims;
}
