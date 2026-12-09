import { createHmac, timingSafeEqual } from "node:crypto";

import { X402Error } from "./types.js";

export interface AccessTokenClaims {
  sub: string;
  purpose: string;
  profile_id?: number | null;
  evidence_hash?: string | null;
  request_id?: string;
  record_id?: string | null;
  record_tx?: string | null;
  iat: number;
  exp: number;
  jti: string;
}

export interface AccessTokenOptions {
  secret: string;
  required: boolean;
  bindPayer: boolean;
  purpose: string;
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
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
  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new X402Error(401, "invalid_access_token", "Access token is malformed.");
  }
  const [payload, supplied] = parts;
  const expected = signature(payload, secret);
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    throw new X402Error(401, "invalid_access_token", "Access token signature is invalid.");
  }

  let claims: AccessTokenClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AccessTokenClaims;
  } catch {
    throw new X402Error(401, "invalid_access_token", "Access token payload is invalid.");
  }
  if (
    typeof claims.sub !== "string" ||
    typeof claims.exp !== "number" ||
    typeof claims.iat !== "number" ||
    typeof claims.purpose !== "string" ||
    typeof claims.jti !== "string"
  ) {
    throw new X402Error(401, "invalid_access_token", "Access token is missing required claims.");
  }
  if (claims.exp <= nowSeconds) {
    throw new X402Error(401, "access_token_expired", "Access token has expired.");
  }
  if (claims.iat > nowSeconds + 60) {
    throw new X402Error(401, "invalid_access_token", "Access token was issued in the future.");
  }
  return claims;
}

export function authenticate(
  req: { headers: Record<string, string | string[] | undefined> },
  options: AccessTokenOptions,
): AccessTokenClaims | null {
  const raw = req.headers["x-access-token"] ?? req.headers.authorization;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value.trim() === "") {
    if (options.required) {
      throw new X402Error(401, "access_token_required", "A verified fan access token is required.");
    }
    return null;
  }
  const trimmed = value.trim();
  const token = trimmed.toLowerCase().startsWith("bearer ")
    ? trimmed.slice(7).trim()
    : trimmed;
  const claims = verifyAccessToken(token, options.secret);
  if (claims.purpose !== options.purpose) {
    throw new X402Error(403, "wrong_token_purpose", `Access token purpose must be ${options.purpose}.`);
  }
  return claims;
}
