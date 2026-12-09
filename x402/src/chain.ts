import { AccountAddress, Transaction, TransactionHash } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient, credentials } from "@concordium/web-sdk/nodejs";

import type { SignableV1 } from "./payment.js";

export type FinalizedTransaction = ReturnType<typeof Transaction.finalize>;

export interface ChainClient {
  getNextAccountNonce(address: AccountAddress.Type): Promise<bigint>;
  getAccountBalance(address: AccountAddress.Type): Promise<bigint>;
  verifySenderSignature(
    transaction: SignableV1,
    signature: SignableV1["signatures"]["sender"],
  ): Promise<boolean>;
  sendTransaction(transaction: FinalizedTransaction): Promise<string>;
  waitForTransactionFinalization(hash: string, timeoutMs: number): Promise<void>;
}

export interface GrpcChainOptions {
  grpcIp: string;
  grpcPort: number;
  secure: boolean;
}

export class GrpcChainClient implements ChainClient {
  private readonly client: ConcordiumGRPCNodeClient;

  constructor(options: GrpcChainOptions) {
    const channelCredentials = options.secure ? credentials.createSsl() : credentials.createInsecure();
    this.client = new ConcordiumGRPCNodeClient(
      options.grpcIp,
      options.grpcPort,
      channelCredentials,
    );
  }

  async getNextAccountNonce(address: AccountAddress.Type): Promise<bigint> {
    const result = await this.client.getNextAccountNonce(address);
    return result.nonce.value;
  }

  async getAccountBalance(address: AccountAddress.Type): Promise<bigint> {
    const info = await this.client.getAccountInfo(address);
    return info.accountAmount.microCcdAmount;
  }

  async verifySenderSignature(
    transaction: SignableV1,
    signature: SignableV1["signatures"]["sender"],
  ): Promise<boolean> {
    const info = await this.client.getAccountInfo(transaction.header.sender);
    return Transaction.verifySignature(transaction, signature, info);
  }

  async sendTransaction(transaction: FinalizedTransaction): Promise<string> {
    const hash = await this.client.sendTransaction(transaction);
    return hash.toString();
  }

  async waitForTransactionFinalization(hash: string, timeoutMs: number): Promise<void> {
    await this.client.waitForTransactionFinalization(
      TransactionHash.fromHexString(hash),
      timeoutMs,
    );
  }
}
