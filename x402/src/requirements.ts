import type { PaymentRequired, PaymentRequirements, X402Network } from "./types.js";
import { X402_VERSION } from "./types.js";

export interface RequirementInput {
  network: X402Network;
  amountMicroCcd: bigint;
  payTo: string;
  feePayer: string;
  resource: string;
  description: string;
  mimeType: string;
  maxTimeoutSeconds: number;
}

export function buildPaymentRequirements(input: RequirementInput): PaymentRequirements {
  if (input.amountMicroCcd <= 0n) throw new Error("amountMicroCcd must be positive");
  return {
    scheme: "exact",
    network: input.network,
    amount: input.amountMicroCcd.toString(),
    asset: "CCD",
    payTo: input.payTo,
    resource: input.resource,
    description: input.description,
    mimeType: input.mimeType,
    maxTimeoutSeconds: input.maxTimeoutSeconds,
    extra: { feePayer: input.feePayer },
  };
}

export function buildPaymentRequired(requirements: PaymentRequirements): PaymentRequired {
  return {
    x402Version: X402_VERSION,
    error: "payment_required",
    accepts: [requirements],
  };
}
