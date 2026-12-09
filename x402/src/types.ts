export const X402_VERSION = 2 as const;

export type X402Network = `ccd:${string}`;

export interface PaymentRequirements {
  scheme: "exact";
  network: X402Network;
  amount: string;
  asset: "CCD";
  payTo: string;
  resource: string;
  description: string;
  mimeType: string;
  maxTimeoutSeconds: number;
  extra: {
    feePayer: string;
  };
}

export interface PaymentPayload {
  x402Version: number;
  resource?: {
    url: string;
    description?: string;
    mimeType?: string;
  };
  accepted?: PaymentRequirements;
  orderId?: string;
  payload: {
    signedTransaction: unknown;
    sender?: string;
  };
}

export interface PaymentRequired {
  x402Version: typeof X402_VERSION;
  error: "payment_required";
  accepts: PaymentRequirements[];
}

export interface VerifyResponse {
  isValid: boolean;
  invalidReason?: string;
  payer?: string;
}

export interface SettlementResponse {
  success: boolean;
  transaction?: string;
  network: X402Network;
  payer?: string;
  errorReason?: string;
}

export interface PaymentContext {
  requirements: PaymentRequirements;
  payer: string;
  transactionHash: string;
}

export class X402Error extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "X402Error";
  }
}
