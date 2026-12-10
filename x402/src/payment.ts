import { Transaction } from "@concordium/web-sdk";

import type { PaymentPayload, PaymentRequirements } from "./types.js";
import { X402_VERSION, X402Error } from "./types.js";

type Signable = ReturnType<typeof Transaction.signableFromJSON>;
export type SignableV1 = Extract<Signable, { version: 1 }>;

function decodeBase64(value: string): Buffer {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${padding}`, "base64");
}

export function decodePaymentHeader(header: string): PaymentPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeBase64(header).toString("utf8"));
  } catch {
    throw new X402Error(400, "invalid_payment_header", "X-PAYMENT must be base64-encoded JSON.");
  }
  if (parsed === null || typeof parsed !== "object") {
    throw new X402Error(400, "invalid_payment_payload", "X-PAYMENT payload must be an object.");
  }
  return parsed as PaymentPayload;
}

export function encodePaymentPayload(payload: PaymentPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

export function validatePaymentPayload(payload: PaymentPayload): void {
  if (payload.x402Version !== X402_VERSION) {
    throw new X402Error(
      400,
      "unsupported_x402_version",
      `Expected x402Version ${X402_VERSION}, got ${String(payload.x402Version)}.`,
    );
  }
  if (payload.payload === null || typeof payload.payload !== "object") {
    throw new X402Error(400, "invalid_payment_payload", "Payment payload is missing payload.");
  }
  if (
    payload.payload.signedTransaction === null ||
    typeof payload.payload.signedTransaction !== "object"
  ) {
    throw new X402Error(
      400,
      "invalid_signed_transaction",
      "Payment payload is missing payload.signedTransaction.",
    );
  }
  if (payload.orderId !== undefined && typeof payload.orderId !== "string") {
    throw new X402Error(400, "invalid_order_id", "orderId must be a string.");
  }
}

export function validateAccepted(
  payload: PaymentPayload,
  requirements: PaymentRequirements,
): void {
  const accepted = payload.accepted;
  if (accepted === undefined) return;
  const fields: Array<keyof PaymentRequirements> = [
    "scheme",
    "network",
    "amount",
    "asset",
    "payTo",
    "resource",
  ];
  for (const field of fields) {
    if (String(accepted[field]) !== String(requirements[field])) {
      throw new X402Error(
        400,
        "accepted_mismatch",
        `Payment payload accepted.${field} does not match the requirement.`,
      );
    }
  }
  if (accepted.extra?.feePayer !== requirements.extra.feePayer) {
    throw new X402Error(
      400,
      "accepted_mismatch",
      "Payment payload accepted.extra.feePayer does not match the requirement.",
    );
  }
}

export function parseSignedTransaction(payload: PaymentPayload): SignableV1 {
  let parsed: Signable;
  try {
    parsed = Transaction.signableFromJSON(payload.payload.signedTransaction);
  } catch (error) {
    throw new X402Error(
      400,
      "invalid_signed_transaction",
      `Could not parse the signed transaction: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (parsed.version !== 1) {
    throw new X402Error(
      400,
      "unsupported_transaction_version",
      "The exact scheme requires a V1 sponsored transaction.",
    );
  }
  return parsed;
}
