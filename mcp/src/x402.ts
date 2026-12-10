import type { McpConfig } from "./config.js";
import { fetchJson, isRecord } from "./http.js";
import type { PaymentRequirements } from "./types.js";

export async function getPaymentRequirements(config: McpConfig): Promise<PaymentRequirements> {
  const body = await fetchJson(`${config.x402Url}/requirements`, {}, 10_000);
  if (!isRecord(body)) throw new Error("x402 server returned a non-object requirement.");
  if (
    typeof body.scheme !== "string" ||
    typeof body.network !== "string" ||
    typeof body.amount !== "string" ||
    typeof body.asset !== "string" ||
    typeof body.payTo !== "string" ||
    !isRecord(body.extra) ||
    typeof body.extra.feePayer !== "string"
  ) {
    throw new Error("x402 server returned an incomplete payment requirement.");
  }
  return body as unknown as PaymentRequirements;
}

export interface Settlement {
  success: boolean;
  transaction: string | null;
  payer: string | null;
  network: string | null;
  error_reason: string | null;
}

export async function settlePayment(
  config: McpConfig,
  paymentPayload: Record<string, unknown>,
): Promise<Settlement> {
  const body = await fetchJson(
    `${config.x402Url}/settle`,
    { method: "POST", body: JSON.stringify({ paymentPayload }) },
    180_000,
  );
  if (!isRecord(body)) throw new Error("x402 facilitator returned a non-object response.");
  return {
    success: body.success === true,
    transaction: typeof body.transaction === "string" ? body.transaction : null,
    payer: typeof body.payer === "string" ? body.payer : null,
    network: typeof body.network === "string" ? body.network : null,
    error_reason: typeof body.errorReason === "string" ? body.errorReason : null,
  };
}
