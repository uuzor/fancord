import {
  AccountAddress,
  CcdAmount,
  DataBlob,
  SequenceNumber,
  Transaction,
  TransactionExpiry,
  buildBasicAccountSigner,
} from "@concordium/web-sdk";

import type { ChainClient, FinalizedTransaction } from "../src/chain.js";
import type { SignableV1 } from "../src/payment.js";
import { buildPaymentRequirements } from "../src/requirements.js";
import type { PaymentPayload, PaymentRequirements } from "../src/types.js";

export const SENDER = "3nsRkrtQVMRtD2Wvm88gEDi6UtqdUVvRN3oGZ1RqNJ3eto8owi";
export const PAY_TO = "4QU9KxjRBafAfE9Sjh4D1jhdkEex9p9TRCWTt7hqSsmEimtyUU";
export const SPONSOR = "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A";
export const OTHER = "2yWkbp92JL9LYVmxgP1QfTDsJs9sMLAWJBYMy8md3SQz5ErzEd";
export const SENDER_KEY = "11".repeat(32);
export const SPONSOR_KEY = "22".repeat(32);
export const NONCE = 42n;
export const AMOUNT = 1_000_000n;
export const MAX_TIMEOUT_SECONDS = 60;

export function requirements(overrides: Partial<PaymentRequirements> = {}): PaymentRequirements {
  return {
    ...buildPaymentRequirements({
      network: "ccd:4221332d34e1694168c2a0c0b3fd0f27",
      amountMicroCcd: AMOUNT,
      payTo: PAY_TO,
      feePayer: SPONSOR,
      resource: "http://127.0.0.1/premium/ticket-guide",
      description: "Test resource",
      mimeType: "application/json",
      maxTimeoutSeconds: MAX_TIMEOUT_SECONDS,
    }),
    ...overrides,
  };
}

export interface PayloadOptions {
  amount?: bigint;
  toAddress?: string;
  sponsor?: string | null;
  sender?: string;
  nonce?: bigint;
  expirySeconds?: bigint;
  memo?: string;
  sign?: boolean;
  accepted?: PaymentRequirements;
}

export async function paymentPayload(options: PayloadOptions = {}): Promise<PaymentPayload> {
  const req = options.accepted ?? requirements();
  const sender = AccountAddress.fromBase58(options.sender ?? SENDER);
  const to = AccountAddress.fromBase58(options.toAddress ?? PAY_TO);
  const sponsor = options.sponsor === undefined ? SPONSOR : options.sponsor;
  const expiry =
    options.expirySeconds ??
    BigInt(Math.floor(Date.now() / 1000) + Math.floor(MAX_TIMEOUT_SECONDS / 2));

  const transfer = options.memo === undefined
    ? Transaction.transfer({
        amount: CcdAmount.fromMicroCcd(options.amount ?? AMOUNT),
        toAddress: to,
      })
    : Transaction.transfer(
        { amount: CcdAmount.fromMicroCcd(options.amount ?? AMOUNT), toAddress: to },
        new DataBlob(Uint8Array.from(Buffer.from(options.memo, "utf8")).buffer),
      );

  // The SDK's transfer overloads produce a union that TypeScript cannot chain
  // through addMetadata/addSponsor without losing the concrete payload type.
  const configured = (transfer as any).addMetadata({
    sender,
    nonce: SequenceNumber.create(options.nonce ?? NONCE),
    expiry: TransactionExpiry.fromEpochSeconds(expiry),
  });
  const built = sponsor === null
    ? configured.build()
    : configured.addSponsor(AccountAddress.fromBase58(sponsor)).build();
  const signed = options.sign === false
    ? built
    : await Transaction.sign(built, buildBasicAccountSigner(SENDER_KEY));
  const json = JSON.parse(
    JSON.stringify(Transaction.toJSON(signed), (_, value) =>
      typeof value === "bigint"
        ? value <= BigInt(Number.MAX_SAFE_INTEGER)
          ? Number(value)
          : value.toString()
        : value,
    ),
  ) as unknown;

  return {
    x402Version: 2,
    accepted: req,
    payload: { signedTransaction: json, sender: sender.address },
  };
}

export class FakeChain implements ChainClient {
  nonce = NONCE;
  balance = 10_000_000n;
  signatureValid = true;
  sent: FinalizedTransaction[] = [];
  waited: { hash: string; timeoutMs: number } | null = null;

  async getNextAccountNonce(_address: AccountAddress.Type): Promise<bigint> {
    return this.nonce;
  }

  async getAccountBalance(_address: AccountAddress.Type): Promise<bigint> {
    return this.balance;
  }

  async verifySenderSignature(
    _transaction: SignableV1,
    _signature: SignableV1["signatures"]["sender"],
  ): Promise<boolean> {
    return this.signatureValid;
  }

  async sendTransaction(transaction: FinalizedTransaction): Promise<string> {
    this.sent.push(transaction);
    return "ab".repeat(32);
  }

  async waitForTransactionFinalization(hash: string, timeoutMs: number): Promise<void> {
    this.waited = { hash, timeoutMs };
  }
}
