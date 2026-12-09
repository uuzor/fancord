import {
  AccountAddress,
  AccountTransactionType,
  Transaction,
  type AccountSigner,
} from "@concordium/web-sdk";

import type { ChainClient } from "./chain.js";
import {
  parseSignedTransaction,
  validateAccepted,
  validatePaymentPayload,
  type SignableV1,
} from "./payment.js";
import type {
  PaymentPayload,
  PaymentRequirements,
  SettlementResponse,
  VerifyResponse,
} from "./types.js";
import { X402Error } from "./types.js";

export interface FacilitatorOptions {
  requirements: PaymentRequirements;
  chain: ChainClient;
  sponsorSigner: AccountSigner;
  finalityTimeoutMs: number;
  now?: () => number;
}

export class Facilitator {
  private readonly requirements: PaymentRequirements;
  private readonly chain: ChainClient;
  private readonly sponsorSigner: AccountSigner;
  private readonly finalityTimeoutMs: number;
  private readonly now: () => number;

  constructor(options: FacilitatorOptions) {
    this.requirements = options.requirements;
    this.chain = options.chain;
    this.sponsorSigner = options.sponsorSigner;
    this.finalityTimeoutMs = options.finalityTimeoutMs;
    this.now = options.now ?? (() => Date.now());
  }

  async verify(payload: PaymentPayload): Promise<VerifyResponse> {
    try {
      const transaction = await this.validate(payload);
      return { isValid: true, payer: transaction.header.sender.address };
    } catch (error) {
      return { isValid: false, invalidReason: errorMessage(error) };
    }
  }

  async settle(payload: PaymentPayload): Promise<SettlementResponse> {
    try {
      const transaction = await this.validate(payload);
      const sponsored = await Transaction.sponsor(transaction, this.sponsorSigner);
      const finalized = Transaction.finalize(sponsored);
      const hash = await this.chain.sendTransaction(finalized);
      await this.chain.waitForTransactionFinalization(hash, this.finalityTimeoutMs);
      return {
        success: true,
        transaction: hash,
        network: this.requirements.network,
        payer: transaction.header.sender.address,
      };
    } catch (error) {
      return {
        success: false,
        network: this.requirements.network,
        errorReason: errorMessage(error),
      };
    }
  }

  private async validate(payload: PaymentPayload): Promise<SignableV1> {
    validatePaymentPayload(payload);
    validateAccepted(payload, this.requirements);
    const transaction = parseSignedTransaction(payload);
    const { header, payload: transfer, signatures } = transaction;

    if (transfer.type !== AccountTransactionType.Transfer &&
        transfer.type !== AccountTransactionType.TransferWithMemo) {
      throw new X402Error(400, "invalid_payload_type", "Only CCD transfers are accepted.");
    }
    if (this.requirements.asset !== "CCD") {
      throw new X402Error(400, "unsupported_asset", "This facilitator only settles CCD.");
    }
    if (payload.orderId !== undefined) {
      if (payload.orderId.trim() === "") {
        throw new X402Error(400, "invalid_order_id", "orderId must not be empty.");
      }
      if (transfer.type !== AccountTransactionType.TransferWithMemo) {
        throw new X402Error(
          400,
          "order_memo_missing",
          "The payment transaction must include the order ID as a memo.",
        );
      }
      const memo = Buffer.from(transfer.memo.data).toString("utf8");
      if (memo !== payload.orderId) {
        throw new X402Error(
          400,
          "order_mismatch",
          "The transaction memo does not match the payment payload orderId.",
        );
      }
    }

    const sponsor = header.sponsor;
    if (sponsor === undefined) {
      throw new X402Error(400, "missing_sponsor", "The transaction has no sponsor.");
    }
    if (sponsor.account.address !== this.requirements.extra.feePayer) {
      throw new X402Error(
        400,
        "wrong_sponsor",
        "The transaction sponsor does not match the required fee payer.",
      );
    }
    if (sponsor.numSignatures !== 1n) {
      throw new X402Error(400, "invalid_sponsor_signature_count", "Sponsor must require one signature.");
    }

    const payTo = this.requirements.payTo;
    if (transfer.toAddress.address !== payTo) {
      throw new X402Error(400, "wrong_recipient", "The transfer recipient does not match payTo.");
    }
    const amount = BigInt(this.requirements.amount);
    if (transfer.amount.microCcdAmount !== amount) {
      throw new X402Error(400, "wrong_amount", "The transfer amount does not match exactly.");
    }
    if (header.sender.address === payTo || header.sender.address === sponsor.account.address) {
      throw new X402Error(
        400,
        "invalid_sender",
        "The sender must not be the recipient or the sponsor.",
      );
    }
    if (payTo === sponsor.account.address) {
      throw new X402Error(400, "invalid_recipient", "The sponsor must not be the recipient.");
    }

    const nowSeconds = BigInt(Math.floor(this.now() / 1000));
    const expiry = header.expiry.expiryEpochSeconds;
    if (expiry <= nowSeconds) {
      throw new X402Error(400, "expired_transaction", "The transaction has expired.");
    }
    if (expiry > nowSeconds + BigInt(this.requirements.maxTimeoutSeconds)) {
      throw new X402Error(
        400,
        "expiry_too_far",
        "The transaction expiry exceeds maxTimeoutSeconds.",
      );
    }

    const senderSignature = signatures.sender;
    if (senderSignature === undefined || Object.keys(senderSignature).length === 0) {
      throw new X402Error(400, "missing_sender_signature", "The sender signature is missing.");
    }
    if (!(await this.chain.verifySenderSignature(transaction, senderSignature))) {
      throw new X402Error(400, "invalid_sender_signature", "The sender signature is invalid.");
    }

    const nextNonce = await this.chain.getNextAccountNonce(header.sender);
    if (header.nonce.value !== nextNonce) {
      throw new X402Error(
        400,
        "invalid_nonce",
        `Expected nonce ${nextNonce.toString()}, got ${header.nonce.value.toString()}.`,
      );
    }

    const balance = await this.chain.getAccountBalance(header.sender);
    if (balance < amount) {
      throw new X402Error(400, "insufficient_balance", "The sender balance cannot cover the transfer.");
    }

    return transaction;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function parseAccount(value: string, field: string): AccountAddress.Type {
  try {
    return AccountAddress.fromBase58(value);
  } catch {
    throw new Error(`${field} must be a valid Concordium account address`);
  }
}
